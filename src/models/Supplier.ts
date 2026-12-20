import mongoose, { Schema } from "mongoose";

const supplierSchema = new Schema({
  name: { type: String, required: true, trim: true },
  contactPerson: { type: String, trim: true, default: "" },
  phone: { type: String, trim: true, default: "" },
  email: { type: String, trim: true, lowercase: true, default: "" },
  productsSupplied: { type: String, trim: true, default: "" },
  outstandingBalanceKobo: { type: Number, default: 0, min: 0 },
  totalPurchasesKobo: { type: Number, default: 0, min: 0 },
  lastPurchaseAt: { type: Date },
  notes: { type: String, trim: true, default: "" },
  active: { type: Boolean, default: true },
}, { timestamps: true });

supplierSchema.index({ name: 1 });

export const Supplier = mongoose.models.Supplier || mongoose.model("Supplier", supplierSchema);
