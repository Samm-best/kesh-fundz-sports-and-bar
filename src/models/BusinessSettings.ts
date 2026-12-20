import mongoose, { Schema } from "mongoose";

const businessSettingsSchema = new Schema({
  singletonKey: { type: String, required: true, unique: true, default: "default" },
  businessName: { type: String, required: true, default: "Kesh Fundz Sports and Bar" },
  description: {
    type: String,
    default:
      "Kesh Fundz Sports and Bar is the perfect spot to relax, shop, and enjoy great chilled drinks and exciting live sports. We bring people together for entertainment, good vibes, friendly service, and unforgettable moments. Whether you are watching your favourite team or hanging out with friends, Kesh Fundz is where sports, fun, and enjoyment meet!",
  },
  address: { type: String, default: "No 4 Ngbo Court Junction" },
  phone: { type: String, default: "08159327393 / 09013861822" },
  email: { type: String, default: "Onwekosisochi25@gmail.com" },
  currencyCode: { type: String, default: "NGN" },
  currencySymbol: { type: String, default: "₦" },
  timezone: { type: String, default: "Africa/Lagos" },
  receiptWidth: { type: String, enum: ["80mm", "58mm", "a4"], default: "80mm" },
  receiptFooter: { type: String, default: "Thank you for visiting Kesh Fundz Sports and Bar!" },
  defaultLowStockThreshold: { type: Number, default: 10, min: 0 },
  allowCashierDiscount: { type: Boolean, default: false },
  maxDiscountPercent: { type: Number, default: 20, min: 0, max: 100 },
  allowNegativeStock: { type: Boolean, default: false },
  backupPolicyNote: { type: String, default: "MongoDB Atlas automated daily snapshots + manual JSON/CSV export." },
}, { timestamps: true });

export const BusinessSettings =
  mongoose.models.BusinessSettings || mongoose.model("BusinessSettings", businessSettingsSchema);

export async function getOrCreateSettings() {
  let settings = await BusinessSettings.findOne({ singletonKey: "default" });
  if (!settings) {
    settings = await BusinessSettings.create({ singletonKey: "default" });
  } else {
    const previousDefaults: Record<string, string> = {
      businessName: "KESH FUNDZ SPORTS & BAR",
      address: "Plot 12, Venue Street, Lagos",
      phone: "+234 800 000 0000",
      email: "operations@keshfundz.com",
      receiptFooter: "Thank you for visiting KESH FUNDZ Sports & Bar!",
    };
    const currentDefaults: Record<string, string> = {
      businessName: "Kesh Fundz Sports and Bar",
      address: "No 4 Ngbo Court Junction",
      phone: "08159327393 / 09013861822",
      email: "Onwekosisochi25@gmail.com",
      receiptFooter: "Thank you for visiting Kesh Fundz Sports and Bar!",
    };

    let updated = false;
    for (const [field, previousValue] of Object.entries(previousDefaults)) {
      if (settings.get(field) === previousValue) {
        settings.set(field, currentDefaults[field]);
        updated = true;
      }
    }
    if (updated) await settings.save();
  }
  return settings;
}
