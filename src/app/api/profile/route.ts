import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { createSessionToken, getSessionUser, setSessionCookie } from "@/lib/auth";
import { recordActivity } from "@/lib/audit";
import { User } from "@/models/User";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectToDatabase();
    const user = await User.findById(sessionUser.id).lean();
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });
    return NextResponse.json({
      profile: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        lastLoginAt: user.lastLoginAt || null,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load profile" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = profileSchema.parse(await request.json());
    await connectToDatabase();
    const user = await User.findById(sessionUser.id).select("+passwordHash");
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    if (body.newPassword) {
      if (!body.currentPassword || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }
      user.passwordHash = await bcrypt.hash(body.newPassword, 12);
    }

    if (body.name) user.name = body.name;
    if (body.phone !== undefined) user.phone = body.phone;
    await user.save();

    const updatedSession = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as "super_admin" | "manager" | "cashier",
    };
    const token = await createSessionToken(updatedSession);
    await setSessionCookie(token);

    await recordActivity({
      actor: updatedSession,
      action: body.newPassword ? "profile.password_change" : "profile.update",
      entityType: "User",
      entityId: String(user._id),
      summary: `${user.name} updated profile${body.newPassword ? " & password" : ""}`,
    });

    return NextResponse.json({ success: true, profile: updatedSession });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid profile details" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to update profile" }, { status: 500 });
  }
}
