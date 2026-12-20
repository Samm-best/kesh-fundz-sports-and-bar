import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Customer } from "@/models/Customer";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(254).optional(),
  notes: z.string().trim().max(400).optional(),
  outstandingBalanceKobo: z.number().int().min(0).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "customers:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const body = updateSchema.parse(await request.json());
    if (user!.role === "cashier") delete body.outstandingBalanceKobo;
    await connectToDatabase();
    const updated = await Customer.findByIdAndUpdate(id, body, { new: true });
    if (!updated) return NextResponse.json({ error: "Customer not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "customer.update",
      entityType: "Customer",
      entityId: String(updated._id),
      summary: `Updated customer ${updated.name}`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update customer" }, { status: 400 });
  }
}
