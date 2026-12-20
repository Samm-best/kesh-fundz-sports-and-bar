import mongoose, { Schema } from "mongoose";

const productSchema = new Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: "" },
  imageUrl: { type: String, trim: true, default: "" },
  costPriceKobo: { type: Number, required: true, min: 0 },
  sellingPriceKobo: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 0, default: 0 },
  lowStockThreshold: { type: Number, required: true, min: 0, default: 10 },
  expiryDate: { type: Date },
  supplierName: { type: String, trim: true, default: "" },
  archived: { type: Boolean, default: false },
}, { timestamps: true });

productSchema.index({ name: 1, category: 1 });

export const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
