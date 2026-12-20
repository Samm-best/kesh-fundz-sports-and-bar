import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { canSeeFinancialCosts, hasPermission } from "@/lib/rbac";
import { Sale } from "@/models/Sale";
import { getOrCreateSettings } from "@/models/BusinessSettings";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "sales:view_all") && !hasPermission(user, "sales:view_own")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await connectToDatabase();
    const sale = await Sale.findById(id).lean();
    if (!sale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    if (!hasPermission(user, "sales:view_all") && String(sale.cashier) !== user!.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const settings = await getOrCreateSettings();
    const showCost = canSeeFinancialCosts(user);

    return NextResponse.json({
      sale: {
        id: String(sale._id),
        receiptNumber: sale.receiptNumber,
        cashierName: sale.cashierNameSnapshot || "Staff",
        customerName: sale.customerNameSnapshot || "Walk-in Customer",
        lines: sale.lines.map((l: {
          product: unknown;
          productCodeSnapshot: string;
          productNameSnapshot: string;
          unitPriceKoboSnapshot: number;
          quantity: number;
          costPriceKoboSnapshot: number;
        }) => ({
          productId: String(l.product),
          code: l.productCodeSnapshot,
          name: l.productNameSnapshot,
          unitPriceKobo: l.unitPriceKoboSnapshot,
          quantity: l.quantity,
          lineTotalKobo: l.unitPriceKoboSnapshot * l.quantity,
          ...(showCost ? { costPriceKobo: l.costPriceKoboSnapshot } : {}),
        })),
        subtotalKobo: sale.subtotalKobo,
        discountKobo: sale.discountKobo,
        totalKobo: sale.totalKobo,
        paymentMethod: sale.paymentMethod,
        status: sale.status,
        createdAt: sale.createdAt,
        reversedAt: sale.reversedAt || null,
        reversedByName: sale.reversedByNameSnapshot || null,
        reversalReason: sale.reversalReason || null,
      },
      business: {
        businessName: settings.businessName,
        address: settings.address,
        phone: settings.phone,
        receiptWidth: settings.receiptWidth,
        receiptFooter: settings.receiptFooter,
        timezone: settings.timezone,
      },
      canReverse: hasPermission(user, "sales:reverse"),
    });
  } catch {
    return NextResponse.json({ error: "Invalid sale identifier" }, { status: 400 });
  }
}
