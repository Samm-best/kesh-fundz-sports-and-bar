import { z } from "zod";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { ActivityLog } from "@/models/ActivityLog";
import { BusinessSettings } from "@/models/BusinessSettings";
import { Customer } from "@/models/Customer";
import { Expense } from "@/models/Expense";
import { Product } from "@/models/Product";
import { Sale } from "@/models/Sale";
import { StockMovement } from "@/models/StockMovement";
import { Supplier } from "@/models/Supplier";
import { User } from "@/models/User";
import { connectToDatabase } from "@/lib/mongodb";

const resetSchema = z.object({
  setupKey: z.string().min(32),
  confirmation: z.literal("RESET ALL DATA"),
});

const collections = [
  ["users", User],
  ["products", Product],
  ["stockMovements", StockMovement],
  ["sales", Sale],
  ["expenses", Expense],
  ["customers", Customer],
  ["suppliers", Supplier],
  ["businessSettings", BusinessSettings],
  ["activityLogs", ActivityLog],
] as const;

export async function POST(request: Request) {
  try {
    const body = resetSchema.parse(await request.json());
    if (!process.env.SETUP_KEY || body.setupKey !== process.env.SETUP_KEY) {
      return NextResponse.json({ error: "Invalid setup key" }, { status: 403 });
    }

    await connectToDatabase();
    const session = await mongoose.connection.startSession();
    let deletedCounts: Record<string, number> = {};
    try {
      await session.withTransaction(async () => {
        const counts: Record<string, number> = {};
        for (const [name, model] of collections) {
          const result = await model.deleteMany({}, { session });
          counts[name] = result.deletedCount;
        }
        deletedCounts = counts;
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({ success: true, deletedCounts });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Provide a valid setup key and the exact confirmation text" },
        { status: 400 },
      );
    }
    console.error("Database reset failed", error);
    return NextResponse.json(
      { error: "Reset failed. Confirm the database supports transactions and try again." },
      { status: 503 },
    );
  }
}
