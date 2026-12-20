import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { parseDateRangeParams } from "@/lib/format";
import { Expense } from "@/models/Expense";

const expenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  amountKobo: z.number().int().min(1),
  date: z.string().optional(),
  description: z.string().trim().max(400).optional().default(""),
  status: z.enum(["approved", "pending"]).optional().default("approved"),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "expenses:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const filter: Record<string, unknown> = { archived: false };
    if (category && category !== "All") filter.category = category;
    if (from || to) {
      const range = parseDateRangeParams(from, to);
      filter.date = { $gte: range.start, $lte: range.end };
    }
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const rows = await Expense.find(filter).sort({ date: -1, createdAt: -1 }).limit(200).lean();
    const totalKobo = rows.reduce((sum, e) => sum + e.amountKobo, 0);

    return NextResponse.json({
      expenses: rows.map((e) => ({
        id: String(e._id),
        title: e.title,
        category: e.category,
        amountKobo: e.amountKobo,
        date: e.date,
        description: e.description || "",
        status: e.status,
        recordedByName: e.recordedByName || "Staff",
      })),
      totalKobo,
      canDelete: hasPermission(user, "expenses:delete"),
    });
  } catch (error) {
    console.error("Failed to fetch expenses", error);
    return NextResponse.json({ error: "Unable to load expenses" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "expenses:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = expenseSchema.parse(await request.json());
    await connectToDatabase();
    const expense = await Expense.create({
      title: body.title,
      category: body.category,
      amountKobo: body.amountKobo,
      date: body.date ? new Date(body.date) : new Date(),
      description: body.description,
      status: body.status,
      recordedBy: user!.id,
      recordedByName: user!.name,
    });

    await recordActivity({
      actor: user,
      action: "expense.create",
      entityType: "Expense",
      entityId: String(expense._id),
      summary: `Recorded expense "${expense.title}"`,
    });

    return NextResponse.json({ expense: { id: String(expense._id), title: expense.title } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid expense details" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to record expense" }, { status: 500 });
  }
}
