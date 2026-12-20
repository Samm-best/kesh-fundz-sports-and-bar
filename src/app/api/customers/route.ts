import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Customer } from "@/models/Customer";

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().max(254).optional().default(""),
  notes: z.string().trim().max(400).optional().default(""),
  outstandingBalanceKobo: z.number().int().min(0).optional().default(0),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "customers:view")) {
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
        { phone: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const canSeeBalance = user!.role !== "cashier";
    const rows = await Customer.find(filter).sort({ name: 1 }).limit(200).lean();

    return NextResponse.json({
      customers: rows.map((c) => ({
        id: String(c._id),
        name: c.name,
        phone: c.phone || "",
        email: c.email || "",
        notes: c.notes || "",
        visitCount: c.visitCount || 0,
        totalSpentKobo: c.totalSpentKobo || 0,
        lastPurchaseAt: c.lastPurchaseAt || null,
        ...(canSeeBalance ? { outstandingBalanceKobo: c.outstandingBalanceKobo || 0 } : {}),
      })),
      canSeeBalance,
    });
  } catch (error) {
    console.error("Failed to fetch customers", error);
    return NextResponse.json({ error: "Unable to load customers" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "customers:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = customerSchema.parse(await request.json());
    await connectToDatabase();
    const customer = await Customer.create({
      name: body.name,
      phone: body.phone,
      email: body.email,
      notes: body.notes,
      outstandingBalanceKobo: user!.role === "cashier" ? 0 : body.outstandingBalanceKobo,
    });

    await recordActivity({
      actor: user,
      action: "customer.create",
      entityType: "Customer",
      entityId: String(customer._id),
      summary: `Added customer ${customer.name}`,
    });

    return NextResponse.json({
      customer: { id: String(customer._id), name: customer.name, phone: customer.phone },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid customer details" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to create customer" }, { status: 500 });
  }
}
