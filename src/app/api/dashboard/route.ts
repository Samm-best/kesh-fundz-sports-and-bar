import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { getLagosDayRange, toLagosYmd } from "@/lib/format";
import { Sale } from "@/models/Sale";
import { Product } from "@/models/Product";
import { Expense } from "@/models/Expense";

export async function GET() {
  const user = await getSessionUser();
  if (!hasPermission(user, "dashboard:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const canSeeProfit = hasPermission(user, "dashboard:profit");
    const canSeeAllSales = hasPermission(user, "sales:view_all");

    const todayRange = getLagosDayRange(0);
    const weekRange = getLagosDayRange(6);

    const todaySaleFilter: Record<string, unknown> = {
      status: "paid",
      createdAt: { $gte: todayRange.start, $lte: todayRange.end },
    };
    if (!canSeeAllSales) {
      todaySaleFilter.cashier = user!.id;
    }

    const weekSaleFilter: Record<string, unknown> = {
      status: "paid",
      createdAt: { $gte: weekRange.start, $lte: weekRange.end },
    };
    if (!canSeeAllSales) {
      weekSaleFilter.cashier = user!.id;
    }

    const recentSaleFilter: Record<string, unknown> = canSeeAllSales ? {} : { cashier: user!.id };

    const [todaySales, weekSales, recentSales, products, todayExpenses] = await Promise.all([
      Sale.find(todaySaleFilter).lean(),
      Sale.find(weekSaleFilter).lean(),
      Sale.find(recentSaleFilter).sort({ createdAt: -1 }).limit(6).lean(),
      Product.find({ archived: false }).lean(),
      canSeeProfit
        ? Expense.find({ archived: false, date: { $gte: todayRange.start, $lte: todayRange.end } }).lean()
        : Promise.resolve([]),
    ]);

    const todayRevenueKobo = todaySales.reduce((s, row) => s + row.totalKobo, 0);
    const todayTxCount = todaySales.length;

    let todayNetProfitKobo: number | null = null;
    if (canSeeProfit) {
      const cogs = todaySales.reduce(
        (sum, s) =>
          sum +
          s.lines.reduce(
            (lSum: number, l: { costPriceKoboSnapshot: number; quantity: number }) =>
              lSum + l.costPriceKoboSnapshot * l.quantity,
            0,
          ),
        0,
      );
      const expenseTotal = todayExpenses.reduce((sum, e) => sum + e.amountKobo, 0);
      todayNetProfitKobo = todayRevenueKobo - cogs - expenseTotal;
    }

    // Build 7-day trend buckets in Africa/Lagos
    const dayBuckets = new Map<string, { label: string; totalKobo: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const ymd = toLagosYmd(d);
      const label = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short" }).format(d);
      dayBuckets.set(ymd, { label, totalKobo: 0 });
    }
    for (const s of weekSales) {
      const ymd = toLagosYmd(s.createdAt);
      const bucket = dayBuckets.get(ymd);
      if (bucket) bucket.totalKobo += s.totalKobo;
    }

    // Top selling products over last 7 days
    const productStats = new Map<string, { name: string; qty: number; revenueKobo: number }>();
    for (const s of weekSales) {
      for (const l of s.lines as Array<{ productNameSnapshot: string; quantity: number; unitPriceKoboSnapshot: number }>) {
        const current = productStats.get(l.productNameSnapshot) || { name: l.productNameSnapshot, qty: 0, revenueKobo: 0 };
        current.qty += l.quantity;
        current.revenueKobo += l.unitPriceKoboSnapshot * l.quantity;
        productStats.set(l.productNameSnapshot, current);
      }
    }
    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenueKobo - a.revenueKobo)
      .slice(0, 5);

    const lowStockItems = products
      .filter((p) => p.quantity <= p.lowStockThreshold)
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 6)
      .map((p) => ({
        id: String(p._id),
        name: p.name,
        code: p.code,
        quantity: p.quantity,
        status: p.quantity === 0 ? "Out" : "Low",
      }));

    return NextResponse.json({
      canSeeProfit,
      kpis: {
        todaySalesKobo: todayRevenueKobo,
        todayTxCount,
        todayNetProfitKobo,
        lowStockCount: products.filter((p) => p.quantity <= p.lowStockThreshold).length,
        outOfStockCount: products.filter((p) => p.quantity === 0).length,
      },
      weeklyTrend: Array.from(dayBuckets.values()),
      topProducts,
      recentTransactions: recentSales.map((s) => ({
        id: String(s._id),
        receiptNumber: s.receiptNumber,
        summary: s.lines
          .slice(0, 2)
          .map((l: { productNameSnapshot: string; quantity: number }) => `${l.productNameSnapshot} ×${l.quantity}`)
          .join(", ") + (s.lines.length > 2 ? ` +${s.lines.length - 2} more` : ""),
        totalKobo: s.totalKobo,
        status: s.status === "reversed" ? "Reversed" : "Paid",
        paymentMethod: s.paymentMethod,
      })),
      lowStockItems,
    });
  } catch (error) {
    console.error("Dashboard load error", error);
    return NextResponse.json({ error: "Unable to load dashboard" }, { status: 500 });
  }
}
