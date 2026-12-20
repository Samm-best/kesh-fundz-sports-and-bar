import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { runWithOptionalTransaction } from "@/lib/db-tx";
import { recordActivity } from "@/lib/audit";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { Supplier } from "@/models/Supplier";
import { getOrCreateSettings } from "@/models/BusinessSettings";

const movementSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  type: z.enum(["purchase", "adjustment", "damaged", "expired"]),
  quantity: z.number().int().refine((v) => v !== 0, "Quantity cannot be zero"),
  reason: z.string().trim().min(3).max(300),
  supplierId: z.string().regex(/^[a-f\d]{24}$/i).optional().nullable(),
  unitCostKobo: z.number().int().min(0).optional(),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "inventory:view") && !hasPermission(user, "stock:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || 50)));

    const movements = await StockMovement.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({
      movements: movements.map((m) => ({
        id: String(m._id),
        productId: String(m.product),
        productCode: m.productCodeSnapshot || "",
        productName: m.productNameSnapshot || "Product",
        signedQuantity: m.signedQuantity,
        quantityAfter: m.quantityAfter ?? null,
        type: m.type,
        reason: m.reason,
        actorName: m.actorNameSnapshot || "Staff",
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch stock movements", error);
    return NextResponse.json({ error: "Unable to load stock movements" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "stock:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof movementSchema>;
  try {
    body = movementSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid stock movement details" }, { status: 400 });
  }

  let signedQuantity = body.quantity;
  if (body.type === "purchase") signedQuantity = Math.abs(body.quantity);
  if (body.type === "damaged" || body.type === "expired") signedQuantity = -Math.abs(body.quantity);

  try {
    await connectToDatabase();
    const settings = await getOrCreateSettings();

    const result = await runWithOptionalTransaction(async (session) => {
      const filter: Record<string, unknown> = { _id: body.productId, archived: false };
      if (signedQuantity < 0 && !settings.allowNegativeStock) {
        filter.quantity = { $gte: Math.abs(signedQuantity) };
      }

      const product = await Product.findOneAndUpdate(
        filter,
        { $inc: { quantity: signedQuantity } },
        { new: true, ...(session ? { session } : {}) },
      );

      if (!product) {
        const existing = await Product.findById(body.productId);
        if (!existing || existing.archived) {
          throw Object.assign(new Error("Product not found or archived"), { status: 404 });
        }
        throw Object.assign(new Error(`Insufficient stock for ${existing.name} (available: ${existing.quantity})`), { status: 409 });
      }

      const [movement] = await StockMovement.create([{
        product: product._id,
        productCodeSnapshot: product.code,
        productNameSnapshot: product.name,
        signedQuantity,
        quantityAfter: product.quantity,
        type: body.type,
        reason: body.reason,
        supplier: body.supplierId || undefined,
        unitCostKobo: body.unitCostKobo ?? product.costPriceKobo,
        actor: user!.id,
        actorNameSnapshot: user!.name,
      }], session ? { session } : undefined);

      if (body.type === "purchase" && body.supplierId) {
        const purchaseAmount = (body.unitCostKobo ?? product.costPriceKobo) * Math.abs(signedQuantity);
        await Supplier.updateOne(
          { _id: body.supplierId },
          { $inc: { totalPurchasesKobo: purchaseAmount }, $set: { lastPurchaseAt: new Date() } },
          session ? { session } : undefined,
        );
      }

      return { product, movement };
    });

    await recordActivity({
      actor: user,
      action: `stock.${body.type}`,
      entityType: "Product",
      entityId: String(result.product._id),
      summary: `${body.type} ${signedQuantity > 0 ? `+${signedQuantity}` : signedQuantity} on ${result.product.name}: ${body.reason}`,
    });

    return NextResponse.json({
      success: true,
      movementId: String(result.movement._id),
      newQuantity: result.product.quantity,
    }, { status: 201 });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: number }).status) : 500;
    const message = error instanceof Error ? error.message : "Unable to record stock movement";
    return NextResponse.json({ error: message }, { status: status >= 400 && status < 600 ? status : 500 });
  }
}
