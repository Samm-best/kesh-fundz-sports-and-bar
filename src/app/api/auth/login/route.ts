import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";
import { recordActivity } from "@/lib/audit";
import { User } from "@/models/User";

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const rate = checkRateLimit(getClientKey(request, "login"), 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please retry in ${rate.retryAfterSec}s.` },
      { status: 429 },
    );
  }

  try {
    const body = loginSchema.parse(await request.json());
    await connectToDatabase();
    const user = await User.findOne({
      $or: [{ email: body.identifier.toLowerCase() }, { name: body.identifier }],
      active: true,
    }).select("+passwordHash");

    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const sessionUser = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as "super_admin" | "manager" | "cashier",
    };

    const token = await createSessionToken(sessionUser);
    await setSessionCookie(token);
    await recordActivity({
      actor: sessionUser,
      action: "auth.login",
      entityType: "User",
      entityId: sessionUser.id,
      summary: `${sessionUser.name} signed in`,
    });

    return NextResponse.json({ user: sessionUser });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid login details" }, { status: 400 });
    }
    console.error("Login failed", error);
    return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 });
  }
}
