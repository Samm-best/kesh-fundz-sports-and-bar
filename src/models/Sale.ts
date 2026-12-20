import mongoose, { Schema } from "mongoose";

const saleLineSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  productCodeSnapshot: { type: String, required: true },
  productNameSnapshot: { type: String, required: true },
  unitPriceKoboSnapshot: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  costPriceKoboSnapshot: { type: Number, required: true, min: 0 },
}, { _id: false });

const saleSchema = new Schema({
  receiptNumber: { type: String, required: true, unique: true },
  cashier: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  cashierNameSnapshot: { type: String, default: "" },
  customer: { type: Schema.Types.ObjectId, ref: "Customer" },
  customerNameSnapshot: { type: String, default: "Walk-in Customer" },
  lines: { type: [saleLineSchema], required: true },
  subtotalKobo: { type: Number, required: true, min: 0 },
  discountKobo: { type: Number, required: true, min: 0, default: 0 },
  totalKobo: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ["cash", "bank_transfer", "pos"], required: true },
  status: { type: String, enum: ["paid", "reversed"], default: "paid", index: true },
  idempotencyKey: { type: String, required: true, unique: true },
  reversedAt: Date,
  reversedBy: { type: Schema.Types.ObjectId, ref: "User" },
  reversedByNameSnapshot: { type: String },
  reversalReason: String,
}, { timestamps: true });

saleSchema.index({ createdAt: -1 });

export const Sale = mongoose.models.Sale || mongoose.model("Sale", saleSchema);
