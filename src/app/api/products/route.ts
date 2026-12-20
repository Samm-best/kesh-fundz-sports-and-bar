import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { canSeeFinancialCosts, hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";

const createProductSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
  costPriceKobo: z.number().int().min(0),
  sellingPriceKobo: z.number().int().min(0),
  quantity: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(10),
  expiryDate: z.string().optional().nullable(),
  supplierName: z.string().trim().max(120).optional().default(""),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "products:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const includeArchived = searchParams.get("includeArchived") === "true" && hasPermission(user, "products:write");

    const filter: Record<string, unknown> = includeArchived ? {} : { archived: false };
    if (category && category !== "All") {
      filter.category = category;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
      ];
    }

    const showCost = canSeeFinancialCosts(user);
    const rows = await Product.find(filter).sort({ name: 1 }).lean();

    const products = rows.map((p) => ({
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
      expiryDate: p.expiryDate || null,
      supplierName: p.supplierName || "",
      archived: Boolean(p.archived),
    }));

    return NextResponse.json({ products, canSeeCost: showCost });
  } catch (error) {
    console.error("Failed to fetch products", error);
    return NextResponse.json({ error: "Unable to load products" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "products:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = createProductSchema.parse(await request.json());
    await connectToDatabase();

    const normalizedCode = body.code.toUpperCase();
    const existing = await Product.findOne({ code: normalizedCode });
    if (existing) {
      return NextResponse.json({ error: `Product code "${normalizedCode}" already exists` }, { status: 409 });
    }

    const product = await Product.create({
      code: normalizedCode,
      name: body.name,
      category: body.category,
      description: body.description,
      imageUrl: body.imageUrl,
      costPriceKobo: body.costPriceKobo,
      sellingPriceKobo: body.sellingPriceKobo,
      quantity: body.quantity,
      lowStockThreshold: body.lowStockThreshold,
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : undefined,
      supplierName: body.supplierName,
      archived: false,
    });

    if (body.quantity > 0) {
      await StockMovement.create({
        product: product._id,
        productCodeSnapshot: product.code,
        productNameSnapshot: product.name,
        signedQuantity: body.quantity,
        quantityAfter: body.quantity,
        type: "purchase",
        reason: "Initial opening stock",
        unitCostKobo: body.costPriceKobo,
        actor: user!.id,
        actorNameSnapshot: user!.name,
      });
    }

    await recordActivity({
      actor: user,
      action: "product.create",
      entityType: "Product",
      entityId: String(product._id),
      summary: `Created product ${product.name} (${product.code})`,
    });

    return NextResponse.json({ product: { id: String(product._id), code: product.code, name: product.name } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid product details" }, { status: 400 });
    }
    console.error("Failed to create product", error);
    return NextResponse.json({ error: "Unable to create product" }, { status: 500 });
  }
}
