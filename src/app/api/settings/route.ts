import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordActivity } from "@/lib/audit";
import { getOrCreateSettings } from "@/models/BusinessSettings";

const settingsSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  address: z.string().trim().max(240).optional(),
  phone: z.string().trim().max(60).optional(),
  email: z.string().trim().max(254).optional(),
  receiptWidth: z.enum(["80mm", "58mm", "a4"]).optional(),
  receiptFooter: z.string().trim().max(240).optional(),
  defaultLowStockThreshold: z.number().int().min(0).max(10000).optional(),
  allowCashierDiscount: z.boolean().optional(),
  maxDiscountPercent: z.number().int().min(0).max(100).optional(),
  allowNegativeStock: z.boolean().optional(),
  backupPolicyNote: z.string().trim().max(500).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!hasPermission(user, "settings:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const s = await getOrCreateSettings();
    return NextResponse.json({
      settings: {
        businessName: s.businessName,
        description: s.description,
        address: s.address,
        phone: s.phone,
        email: s.email,
        currencyCode: s.currencyCode,
        currencySymbol: s.currencySymbol,
        timezone: s.timezone,
        receiptWidth: s.receiptWidth,
        receiptFooter: s.receiptFooter,
        defaultLowStockThreshold: s.defaultLowStockThreshold,
        allowCashierDiscount: s.allowCashierDiscount,
        maxDiscountPercent: s.maxDiscountPercent,
        allowNegativeStock: s.allowNegativeStock,
        backupPolicyNote: s.backupPolicyNote,
      },
      canWrite: hasPermission(user, "settings:write"),
    });
  } catch (error) {
    console.error("Failed to fetch settings", error);
    return NextResponse.json({ error: "Unable to load settings" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasPermission(user, "settings:write")) {
    return NextResponse.json({ error: "Forbidden: modifying settings requires Super Admin" }, { status: 403 });
  }

  try {
    const body = settingsSchema.parse(await request.json());
    await connectToDatabase();
    const settings = await getOrCreateSettings();
    Object.assign(settings, body);
    await settings.save();

    await recordActivity({
      actor: user,
      action: "settings.update",
      entityType: "BusinessSettings",
      entityId: String(settings._id),
      summary: "Updated business & security settings",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid settings values" }, { status: 400 });
    }
    return NextResponse.json({ error: "Unable to save settings" }, { status: 500 });
  }
}
