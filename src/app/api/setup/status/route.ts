import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/models/User";

export async function GET() {
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({ configured: false, needsSetup: false });
  }
  try {
    await connectToDatabase();
    const count = await User.countDocuments();
    return NextResponse.json({ configured: true, needsSetup: count === 0 });
  } catch {
    return NextResponse.json({ configured: false, needsSetup: false });
  }
}
