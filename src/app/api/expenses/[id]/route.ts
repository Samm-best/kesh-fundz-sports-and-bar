import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { Expense } from "@/models/Expense";

const updateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  amountKobo: z.number().int().min(1).optional(),
  date: z.string().optional(),
  description: z.string().trim().max(400).optional(),
  status: z.enum(["approved", "pending"]).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "expenses:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  try {
    const body = updateSchema.parse(await request.json());
    await connectToDatabase();
    const update: Record<string, unknown> = { ...body };
    if (body.date) update.date = new Date(body.date);
    const updated = await Expense.findOneAndUpdate({ _id: id, archived: false }, update, { new: true });
    if (!updated) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "expense.update",
      entityType: "Expense",
      entityId: String(updated._id),
      summary: `Updated expense "${updated.title}"`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to update expense" }, { status: 400 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "expenses:delete")) {
    return NextResponse.json({ error: "Forbidden: deleting expenses requires Super Admin" }, { status: 403 });
  }
  const { id } = await params;
  try {
    await connectToDatabase();
    const deleted = await Expense.findOneAndUpdate({ _id: id, archived: false }, { archived: true }, { new: true });
    if (!deleted) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    await recordActivity({
      actor: user,
      action: "expense.delete",
      entityType: "Expense",
      entityId: String(deleted._id),
      summary: `Archived/deleted expense "${deleted.title}"`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete expense" }, { status: 500 });
  }
}
