import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { User } from "@/models/User";

const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  role: z.enum(["super_admin", "manager", "cashier"]).optional(),
  active: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "staff:manage")) {
    return NextResponse.json({ error: "Forbidden: staff management requires Super Admin" }, { status: 403 });
  }

  const { id } = await params;
  try {
    const body = updateStaffSchema.parse(await request.json());
    await connectToDatabase();

    if (id === user!.id && body.active === false) {
      return NextResponse.json({ error: "You cannot deactivate your own active account" }, { status: 400 });
    }

    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.phone !== undefined) update.phone = body.phone;
    if (body.role !== undefined) update.role = body.role;
    if (body.active !== undefined) update.active = body.active;
    if (body.newPassword) {
      update.passwordHash = await bcrypt.hash(body.newPassword, 12);
    }

    const updated = await User.findByIdAndUpdate(id, update, { new: true });
    if (!updated) return NextResponse.json({ error: "Staff account not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "staff.update",
      entityType: "User",
      entityId: String(updated._id),
      summary: `Updated staff account ${updated.name} (role: ${updated.role}, active: ${updated.active}${body.newPassword ? ", password reset" : ""})`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid staff update payload" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to update staff account" }, { status: 500 });
  }
}
