import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

const seedSchema = z.object({
  setupKey: z.string().min(32),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  try {
    const body = seedSchema.parse(await request.json());
    if (!process.env.SETUP_KEY || body.setupKey !== process.env.SETUP_KEY) {
      return NextResponse.json({ error: "Invalid setup key" }, { status: 403 });
    }
    await connectToDatabase();
    const count = await User.countDocuments();
    if (count > 0) {
      return NextResponse.json({ error: "Initial setup has already been completed" }, { status: 409 });
    }
    const passwordHash = await bcrypt.hash(body.password, 12);
    const owner = await User.create({ name: body.name, email: body.email, passwordHash, role: "super_admin", active: true });
    return NextResponse.json({ success: true, user: { id: String(owner._id), name: owner.name, email: owner.email, role: owner.role } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid setup details" }, { status: 400 });
    }
    console.error("Owner setup failed", error);
    return NextResponse.json({ error: "Setup service unavailable" }, { status: 503 });
  }
}
