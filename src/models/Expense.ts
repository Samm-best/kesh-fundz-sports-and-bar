import mongoose, { Schema } from "mongoose";

const expenseSchema = new Schema({
  title: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  amountKobo: { type: Number, required: true, min: 1 },
  date: { type: Date, required: true, default: Date.now },
  description: { type: String, trim: true, default: "" },
  status: { type: String, enum: ["approved", "pending"], default: "approved" },
  recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  recordedByName: { type: String, default: "" },
  archived: { type: Boolean, default: false },
}, { timestamps: true });

expenseSchema.index({ date: -1, archived: 1 });

export const Expense = mongoose.models.Expense || mongoose.model("Expense", expenseSchema);
