import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { User } from "@/models/User";
import { ActivityLog } from "@/models/ActivityLog";

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  role: z.enum(["super_admin", "manager", "cashier"]),
  password: z.string().min(8).max(128),
});

export async function GET() {
  const user = await getSessionUser();
  if (!hasPermission(user, "staff:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const [users, logs] = await Promise.all([
      User.find({}).sort({ createdAt: 1 }).lean(),
      hasPermission(user, "audit:view")
        ? ActivityLog.find({}).sort({ createdAt: -1 }).limit(30).lean()
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      staff: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        phone: u.phone || "",
        role: u.role,
        active: Boolean(u.active),
        lastLoginAt: u.lastLoginAt || null,
      })),
      activityLogs: logs.map((l) => ({
        id: String(l._id),
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        summary: l.summary,
        createdAt: l.createdAt,
      })),
      canManage: hasPermission(user, "staff:manage"),
    });
  } catch (error) {
    console.error("Failed to fetch staff", error);
    return NextResponse.json({ error: "Unable to load staff" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "staff:manage")) {
    return NextResponse.json({ error: "Forbidden: staff management requires Super Admin" }, { status: 403 });
  }

  try {
    const body = createStaffSchema.parse(await request.json());
    await connectToDatabase();

    const exists = await User.findOne({ email: body.email.toLowerCase() });
    if (exists) {
      return NextResponse.json({ error: "A staff account with this email already exists" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const created = await User.create({
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone,
      role: body.role,
      passwordHash,
      active: true,
    });

    await recordActivity({
      actor: user,
      action: "staff.create",
      entityType: "User",
      entityId: String(created._id),
      summary: `Created staff account for ${created.name} (${created.role})`,
    });

    return NextResponse.json({
      staff: { id: String(created._id), name: created.name, email: created.email, role: created.role },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid staff details (password min 8 chars)" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to create staff account" }, { status: 500 });
  }
}
