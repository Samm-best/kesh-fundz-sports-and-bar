import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Supplier } from "@/models/Supplier";

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().max(254).optional().default(""),
  productsSupplied: z.string().trim().max(300).optional().default(""),
  outstandingBalanceKobo: z.number().int().min(0).optional().default(0),
  notes: z.string().trim().max(400).optional().default(""),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "suppliers:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const filter: Record<string, unknown> = { active: true };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { contactPerson: { $regex: search, $options: "i" } },
        { productsSupplied: { $regex: search, $options: "i" } },
      ];
    }

    const rows = await Supplier.find(filter).sort({ name: 1 }).limit(200).lean();
    return NextResponse.json({
      suppliers: rows.map((s) => ({
        id: String(s._id),
        name: s.name,
        contactPerson: s.contactPerson || "",
        phone: s.phone || "",
        email: s.email || "",
        productsSupplied: s.productsSupplied || "",
        outstandingBalanceKobo: s.outstandingBalanceKobo || 0,
        totalPurchasesKobo: s.totalPurchasesKobo || 0,
        lastPurchaseAt: s.lastPurchaseAt || null,
        notes: s.notes || "",
      })),
    });
  } catch (error) {
    console.error("Failed to fetch suppliers", error);
    return NextResponse.json({ error: "Unable to load suppliers" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "suppliers:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = supplierSchema.parse(await request.json());
    await connectToDatabase();
    const supplier = await Supplier.create(body);

    await recordActivity({
      actor: user,
      action: "supplier.create",
      entityType: "Supplier",
      entityId: String(supplier._id),
      summary: `Added supplier ${supplier.name}`,
    });

    return NextResponse.json({ supplier: { id: String(supplier._id), name: supplier.name } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid supplier details" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to create supplier" }, { status: 500 });
  }
}
