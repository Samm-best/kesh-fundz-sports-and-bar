import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { canSeeFinancialCosts, hasPermission } from "@/lib/rbac";
import { runWithOptionalTransaction } from "@/lib/db-tx";
import { recordActivity } from "@/lib/audit";
import { getLagosDayRange, parseDateRangeParams } from "@/lib/format";
import { Product } from "@/models/Product";
import { Sale } from "@/models/Sale";
import { StockMovement } from "@/models/StockMovement";
import { Customer } from "@/models/Customer";
import { getOrCreateSettings } from "@/models/BusinessSettings";

const saleSchema = z.object({
  idempotencyKey: z.string().min(16).max(128),
  paymentMethod: z.enum(["cash", "bank_transfer", "pos"]),
  discountKobo: z.number().int().min(0).default(0),
  customerId: z.string().regex(/^[a-f\d]{24}$/i).optional().nullable(),
  lines: z.array(z.object({
    productId: z.string().regex(/^[a-f\d]{24}$/i),
    quantity: z.number().int().min(1).max(100000),
  })).min(1).max(500),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "sales:view_all") && !hasPermission(user, "sales:view_own")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const status = searchParams.get("status") || "";
    const paymentMethod = searchParams.get("paymentMethod") || "";
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 25)));

    const filter: Record<string, unknown> = {};
    const canViewAll = hasPermission(user, "sales:view_all");
    if (!canViewAll) {
      filter.cashier = user!.id;
      const today = getLagosDayRange(0);
      filter.createdAt = { $gte: today.start, $lte: today.end };
    } else if (from || to) {
      const range = parseDateRangeParams(from, to);
      filter.createdAt = { $gte: range.start, $lte: range.end };
    }

    if (status === "paid" || status === "reversed") filter.status = status;
    if (paymentMethod === "cash" || paymentMethod === "bank_transfer" || paymentMethod === "pos") {
      filter.paymentMethod = paymentMethod;
    }
    if (search) {
      filter.$or = [
        { receiptNumber: { $regex: search, $options: "i" } },
        { customerNameSnapshot: { $regex: search, $options: "i" } },
        { cashierNameSnapshot: { $regex: search, $options: "i" } },
      ];
    }

    const [total, rows] = await Promise.all([
      Sale.countDocuments(filter),
      Sale.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const showCost = canSeeFinancialCosts(user);
    const sales = rows.map((s) => ({
      id: String(s._id),
      receiptNumber: s.receiptNumber,
      cashierName: s.cashierNameSnapshot || "Staff",
      customerName: s.customerNameSnapshot || "Walk-in Customer",
      subtotalKobo: s.subtotalKobo,
      discountKobo: s.discountKobo,
      totalKobo: s.totalKobo,
      paymentMethod: s.paymentMethod,
      status: s.status,
      itemCount: s.lines.reduce((acc: number, l: { quantity: number }) => acc + l.quantity, 0),
      createdAt: s.createdAt,
      reversedAt: s.reversedAt || null,
      reversalReason: s.reversalReason || null,
      ...(showCost ? {
        cogsKobo: s.lines.reduce((acc: number, l: { costPriceKoboSnapshot: number; quantity: number }) => acc + l.costPriceKoboSnapshot * l.quantity, 0),
      } : {}),
    }));

    return NextResponse.json({
      sales,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    console.error("Failed to fetch sales", error);
    return NextResponse.json({ error: "Unable to load sales history" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "pos:create_sale")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof saleSchema>;
  try {
    body = saleSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid sale details" }, { status: 400 });
  }

  await connectToDatabase();
  const settings = await getOrCreateSettings();

  if (body.discountKobo > 0) {
    const canDiscount = hasPermission(user, "pos:apply_discount") || settings.allowCashierDiscount;
    if (!canDiscount) {
      return NextResponse.json({ error: "You are not authorized to apply discounts" }, { status: 403 });
    }
  }

  const existing = await Sale.findOne({ idempotencyKey: body.idempotencyKey });
  if (existing) {
    return NextResponse.json({
      success: true,
      saleId: String(existing._id),
      receiptNumber: existing.receiptNumber,
      totalKobo: existing.totalKobo,
      duplicate: true,
    });
  }

  // Merge duplicate product lines safely
  const mergedMap = new Map<string, number>();
  for (const line of body.lines) {
    mergedMap.set(line.productId, (mergedMap.get(line.productId) || 0) + line.quantity);
  }
  const normalizedLines = Array.from(mergedMap.entries()).map(([productId, quantity]) => ({ productId, quantity }));

  let customerName = "Walk-in Customer";
  if (body.customerId) {
    const customer = await Customer.findOne({ _id: body.customerId, active: true });
    if (!customer) {
      return NextResponse.json({ error: "Selected customer not found" }, { status: 404 });
    }
    customerName = customer.name;
  }

  const decremented: Array<{ productId: string; quantity: number }> = [];

  try {
    const createdSale = await runWithOptionalTransaction(
      async (session) => {
        const ids = normalizedLines.map((l) => l.productId);
        const query = Product.find({ _id: { $in: ids }, archived: false });
        if (session) query.session(session);
        const products = await query;

        if (products.length !== ids.length) {
          throw Object.assign(new Error("One or more products are unavailable or archived"), { status: 409 });
        }

        let subtotalKobo = 0;
        const saleLines = [];

        for (const line of normalizedLines) {
          const product = products.find((item) => String(item._id) === line.productId);
          if (!product) throw Object.assign(new Error("Product unavailable"), { status: 409 });

          const filter = settings.allowNegativeStock
            ? { _id: product._id }
            : { _id: product._id, quantity: { $gte: line.quantity } };

          const updatedProduct = await Product.findOneAndUpdate(
            filter,
            { $inc: { quantity: -line.quantity } },
            { new: true, ...(session ? { session } : {}) },
          );

          if (!updatedProduct) {
            throw Object.assign(new Error(`Insufficient stock for ${product.name}`), { status: 409 });
          }

          if (!session) {
            decremented.push({ productId: String(product._id), quantity: line.quantity });
          }

          subtotalKobo += product.sellingPriceKobo * line.quantity;
          saleLines.push({
            product: product._id,
            productCodeSnapshot: product.code,
            productNameSnapshot: product.name,
            unitPriceKoboSnapshot: product.sellingPriceKobo,
            quantity: line.quantity,
            costPriceKoboSnapshot: product.costPriceKobo,
            quantityAfter: updatedProduct.quantity,
          });
        }

        if (body.discountKobo > subtotalKobo) {
          throw Object.assign(new Error("Discount cannot exceed subtotal"), { status: 400 });
        }
        const maxDiscountKobo = Math.floor((subtotalKobo * (settings.maxDiscountPercent ?? 100)) / 100);
        if (body.discountKobo > maxDiscountKobo) {
          throw Object.assign(new Error(`Discount exceeds maximum allowed (${settings.maxDiscountPercent}%)`), { status: 400 });
        }

        const totalKobo = subtotalKobo - body.discountKobo;
        const receiptNumber = `KF-${Date.now().toString().slice(-8)}-${Math.floor(1000 + Math.random() * 9000)}`;

        const [sale] = await Sale.create([{
          receiptNumber,
          cashier: user!.id,
          cashierNameSnapshot: user!.name,
          customer: body.customerId || undefined,
          customerNameSnapshot: customerName,
          lines: saleLines.map((l) => ({
            product: l.product,
            productCodeSnapshot: l.productCodeSnapshot,
            productNameSnapshot: l.productNameSnapshot,
            unitPriceKoboSnapshot: l.unitPriceKoboSnapshot,
            quantity: l.quantity,
            costPriceKoboSnapshot: l.costPriceKoboSnapshot,
          })),
          subtotalKobo,
          discountKobo: body.discountKobo,
          totalKobo,
          paymentMethod: body.paymentMethod,
          status: "paid",
          idempotencyKey: body.idempotencyKey,
        }], session ? { session } : undefined);

        for (const line of saleLines) {
          await StockMovement.create([{
            product: line.product,
            productCodeSnapshot: line.productCodeSnapshot,
            productNameSnapshot: line.productNameSnapshot,
            signedQuantity: -line.quantity,
            quantityAfter: line.quantityAfter,
            type: "sale",
            reason: `Sale ${receiptNumber}`,
            sourceSale: sale._id,
            actor: user!.id,
            actorNameSnapshot: user!.name,
          }], session ? { session } : undefined);
        }

        if (body.customerId) {
          await Customer.updateOne(
            { _id: body.customerId },
            { $inc: { totalSpentKobo: totalKobo, visitCount: 1 }, $set: { lastPurchaseAt: new Date() } },
            session ? { session } : undefined,
          );
        }

        return sale;
      },
      async () => {
        for (const item of decremented) {
          await Product.updateOne({ _id: item.productId }, { $inc: { quantity: item.quantity } });
        }
      },
    );

    await recordActivity({
      actor: user,
      action: "sale.create",
      entityType: "Sale",
      entityId: String(createdSale._id),
      summary: `Completed sale ${createdSale.receiptNumber} (${body.paymentMethod})`,
    });

    return NextResponse.json({
      success: true,
      saleId: String(createdSale._id),
      receiptNumber: createdSale.receiptNumber,
      totalKobo: createdSale.totalKobo,
    }, { status: 201 });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: number }).status) : 500;
    const message = error instanceof Error ? error.message : "Unable to complete sale";
    console.error("Sale failed", error);
    return NextResponse.json({ error: message }, { status: status >= 400 && status < 600 ? status : 500 });
  }
}
