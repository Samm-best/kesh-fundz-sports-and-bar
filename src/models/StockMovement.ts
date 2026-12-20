import mongoose, { Schema } from "mongoose";

const stockMovementSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  productCodeSnapshot: { type: String, default: "" },
  productNameSnapshot: { type: String, default: "" },
  signedQuantity: { type: Number, required: true },
  quantityAfter: { type: Number },
  type: { type: String, enum: ["purchase", "sale", "adjustment", "damaged", "expired", "reversal"], required: true },
  reason: { type: String, required: true, trim: true },
  supplier: { type: Schema.Types.ObjectId, ref: "Supplier" },
  unitCostKobo: { type: Number, min: 0 },
  sourceSale: { type: Schema.Types.ObjectId, ref: "Sale" },
  actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
  actorNameSnapshot: { type: String, default: "" },
}, { timestamps: true });

stockMovementSchema.index({ createdAt: -1 });

export const StockMovement = mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
