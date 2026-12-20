import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { parseDateRangeParams } from "@/lib/format";
import { Sale } from "@/models/Sale";
import { Expense } from "@/models/Expense";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { getOrCreateSettings } from "@/models/BusinessSettings";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "reports:view")) {
    return NextResponse.json({ error: "Forbidden: reports require Manager or Super Admin" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const { start, end } = parseDateRangeParams(searchParams.get("from"), searchParams.get("to"));
    const settings = await getOrCreateSettings();

    const [sales, expenses, products, movements] = await Promise.all([
      Sale.find({ createdAt: { $gte: start, $lte: end } }).lean(),
      Expense.find({ archived: false, date: { $gte: start, $lte: end } }).lean(),
      Product.find({ archived: false }).lean(),
      StockMovement.find({ createdAt: { $gte: start, $lte: end } }).lean(),
    ]);

    const paidSales = sales.filter((s) => s.status === "paid");
    const reversedSales = sales.filter((s) => s.status === "reversed");

    const grossSalesKobo = paidSales.reduce((acc, s) => acc + s.subtotalKobo, 0);
    const discountsKobo = paidSales.reduce((acc, s) => acc + s.discountKobo, 0);
    const netSalesKobo = paidSales.reduce((acc, s) => acc + s.totalKobo, 0);
    const reversedTotalKobo = reversedSales.reduce((acc, s) => acc + s.totalKobo, 0);

    const cogsKobo = paidSales.reduce(
      (acc, s) =>
        acc +
        s.lines.reduce(
          (lAcc: number, l: { costPriceKoboSnapshot: number; quantity: number }) =>
            lAcc + l.costPriceKoboSnapshot * l.quantity,
          0,
        ),
      0,
    );
    const grossProfitKobo = netSalesKobo - cogsKobo;
    const totalExpensesKobo = expenses.reduce((acc, e) => acc + e.amountKobo, 0);
    const netProfitEstimateKobo = grossProfitKobo - totalExpensesKobo;

    const paymentBreakdown = {
      cash: paidSales.filter((s) => s.paymentMethod === "cash").reduce((a, s) => a + s.totalKobo, 0),
      bank_transfer: paidSales.filter((s) => s.paymentMethod === "bank_transfer").reduce((a, s) => a + s.totalKobo, 0),
      pos: paidSales.filter((s) => s.paymentMethod === "pos").reduce((a, s) => a + s.totalKobo, 0),
    };

    const productPerfMap = new Map<string, { code: string; name: string; qtySold: number; revenueKobo: number; cogsKobo: number }>();
    for (const s of paidSales) {
      for (const l of s.lines as Array<{
        productCodeSnapshot: string;
        productNameSnapshot: string;
        quantity: number;
        unitPriceKoboSnapshot: number;
        costPriceKoboSnapshot: number;
      }>) {
        const prev = productPerfMap.get(l.productCodeSnapshot) || {
          code: l.productCodeSnapshot,
          name: l.productNameSnapshot,
          qtySold: 0,
          revenueKobo: 0,
          cogsKobo: 0,
        };
        prev.qtySold += l.quantity;
        prev.revenueKobo += l.unitPriceKoboSnapshot * l.quantity;
        prev.cogsKobo += l.costPriceKoboSnapshot * l.quantity;
        productPerfMap.set(l.productCodeSnapshot, prev);
      }
    }

    const expenseByCategory = new Map<string, number>();
    for (const e of expenses) {
      expenseByCategory.set(e.category, (expenseByCategory.get(e.category) || 0) + e.amountKobo);
    }

    const stockMovementCounts: Record<string, number> = {};
    for (const m of movements) {
      stockMovementCounts[m.type] = (stockMovementCounts[m.type] || 0) + Math.abs(m.signedQuantity);
    }

    const inventoryValuationKobo = products.reduce((acc, p) => acc + p.costPriceKobo * p.quantity, 0);
    const inventoryRetailValueKobo = products.reduce((acc, p) => acc + p.sellingPriceKobo * p.quantity, 0);

    return NextResponse.json({
      period: { start, end, timezone: settings.timezone },
      definitions: {
        costMethod: "Sale-time snapshot cost (costPriceKoboSnapshot × quantity)",
        netSalesRule: "Completed paid sales minus discounts (reversed sales excluded and reported separately)",
        netProfitRule: "Operational estimate: Gross Profit minus recorded non-archived operating expenses",
      },
      summary: {
        paidCount: paidSales.length,
        reversedCount: reversedSales.length,
        reversedTotalKobo,
        grossSalesKobo,
        discountsKobo,
        netSalesKobo,
        cogsKobo,
        grossProfitKobo,
        totalExpensesKobo,
        netProfitEstimateKobo,
      },
      paymentBreakdown,
      productPerformance: Array.from(productPerfMap.values()).sort((a, b) => b.revenueKobo - a.revenueKobo),
      expenseCategories: Array.from(expenseByCategory.entries()).map(([category, amountKobo]) => ({ category, amountKobo })),
      inventory: {
        activeSkuCount: products.length,
        totalUnits: products.reduce((acc, p) => acc + p.quantity, 0),
        lowStockCount: products.filter((p) => p.quantity > 0 && p.quantity <= p.lowStockThreshold).length,
        outOfStockCount: products.filter((p) => p.quantity === 0).length,
        valuationCostKobo: inventoryValuationKobo,
        valuationRetailKobo: inventoryRetailValueKobo,
      },
      stockMovementCounts,
    });
  } catch (error) {
    console.error("Failed to generate report", error);
    return NextResponse.json({ error: "Unable to generate reports" }, { status: 500 });
  }
}
