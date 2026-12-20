import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Supplier } from "@/models/Supplier";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(254).optional(),
  productsSupplied: z.string().trim().max(300).optional(),
  outstandingBalanceKobo: z.number().int().min(0).optional(),
  notes: z.string().trim().max(400).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "suppliers:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const body = updateSchema.parse(await request.json());
    await connectToDatabase();
    const updated = await Supplier.findByIdAndUpdate(id, body, { new: true });
    if (!updated) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "supplier.update",
      entityType: "Supplier",
      entityId: String(updated._id),
      summary: `Updated supplier ${updated.name}`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update supplier" }, { status: 400 });
  }
}
