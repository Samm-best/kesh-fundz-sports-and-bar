import mongoose, { Schema } from "mongoose";

const customerSchema = new Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  email: { type: String, trim: true, lowercase: true, default: "" },
  notes: { type: String, trim: true, default: "" },
  outstandingBalanceKobo: { type: Number, default: 0, min: 0 },
  totalSpentKobo: { type: Number, default: 0, min: 0 },
  visitCount: { type: Number, default: 0, min: 0 },
  lastPurchaseAt: { type: Date },
  active: { type: Boolean, default: true },
}, { timestamps: true });

customerSchema.index({ name: 1, phone: 1 });

export const Customer = mongoose.models.Customer || mongoose.model("Customer", customerSchema);
