import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { canSeeFinancialCosts, hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Product } from "@/models/Product";

const updateProductSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  costPriceKobo: z.number().int().min(0).optional(),
  sellingPriceKobo: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  expiryDate: z.string().optional().nullable(),
  supplierName: z.string().trim().max(120).optional(),
  archived: z.boolean().optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "products:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    await connectToDatabase();
    const p = await Product.findById(id).lean();
    if (!p) return NextResponse.json({ error: "Product not found" }, { status: 404 });
    const showCost = canSeeFinancialCosts(user);
    return NextResponse.json({
      product: {
        id: String(p._id),
        code: p.code,
        name: p.name,
        category: p.category,
        description: p.description || "",
        imageUrl: p.imageUrl || "",
        sellingPriceKobo: p.sellingPriceKobo,
        ...(showCost ? { costPriceKobo: p.costPriceKobo } : {}),
        quantity: p.quantity,
        lowStockThreshold: p.lowStockThreshold,
        expiryDate: p.expiryDate ? new Date(p.expiryDate).toISOString().slice(0, 10) : "",
        supplierName: p.supplierName || "",
        archived: Boolean(p.archived),
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid product identifier" }, { status: 400 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "products:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const body = updateProductSchema.parse(await request.json());
    await connectToDatabase();

    if (body.code) {
      const normalized = body.code.toUpperCase();
      const dup = await Product.findOne({ code: normalized, _id: { $ne: id } });
      if (dup) {
        return NextResponse.json({ error: `Product code "${normalized}" already exists` }, { status: 409 });
      }
      body.code = normalized;
    }

    const updateData: Record<string, unknown> = { ...body };
    if (body.expiryDate !== undefined) {
      updateData.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
    }

    const updated = await Product.findByIdAndUpdate(id, updateData, { new: true });
    if (!updated) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: body.archived ? "product.archive" : "product.update",
      entityType: "Product",
      entityId: String(updated._id),
      summary: `${body.archived ? "Archived" : "Updated"} product ${updated.name} (${updated.code})`,
    });

    return NextResponse.json({ product: { id: String(updated._id), code: updated.code, name: updated.name, archived: updated.archived } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid product updates" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to update product" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "products:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    await connectToDatabase();
    const archived = await Product.findByIdAndUpdate(id, { archived: true }, { new: true });
    if (!archived) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "product.archive",
      entityType: "Product",
      entityId: String(archived._id),
      summary: `Archived product ${archived.name} (${archived.code})`,
    });

    return NextResponse.json({ success: true, archived: true });
  } catch {
    return NextResponse.json({ error: "Unable to archive product" }, { status: 500 });
  }
}
