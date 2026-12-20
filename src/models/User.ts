import mongoose, { Schema, InferSchemaType } from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["super_admin", "manager", "cashier"], required: true },
  active: { type: Boolean, default: true },
  lastLoginAt: { type: Date },
}, { timestamps: true });

export type UserDocument = InferSchemaType<typeof userSchema>;

export const User = mongoose.models.User || mongoose.model("User", userSchema);
