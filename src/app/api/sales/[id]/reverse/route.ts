import { z } from "zod";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSessionUser } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { runWithOptionalTransaction } from "@/lib/db-tx";
import { recordActivity } from "@/lib/audit";
import { Sale } from "@/models/Sale";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { Customer } from "@/models/Customer";

const reverseSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!hasPermission(user, "sales:reverse")) {
    return NextResponse.json({ error: "Forbidden: reversal requires Manager or Super Admin" }, { status: 403 });
  }

  let body: z.infer<typeof reverseSchema>;
  try {
    body = reverseSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "A reversal reason of at least 3 characters is required" }, { status: 400 });
  }

  const { id } = await params;
  try {
    await connectToDatabase();

    const updatedSale = await runWithOptionalTransaction(async (session) => {
      const sale = await Sale.findOneAndUpdate(
        { _id: id, status: "paid" },
        {
          $set: {
            status: "reversed",
            reversedAt: new Date(),
            reversedBy: user!.id,
            reversedByNameSnapshot: user!.name,
            reversalReason: body.reason,
          },
        },
        { new: true, ...(session ? { session } : {}) },
      );

      if (!sale) {
        const existing = await Sale.findById(id);
        if (!existing) throw Object.assign(new Error("Sale not found"), { status: 404 });
        throw Object.assign(new Error("Sale has already been reversed"), { status: 409 });
      }

      for (const line of sale.lines) {
        const updatedProduct = await Product.findByIdAndUpdate(
          line.product,
          { $inc: { quantity: line.quantity } },
          { new: true, ...(session ? { session } : {}) },
        );

        await StockMovement.create([{
          product: line.product,
          productCodeSnapshot: line.productCodeSnapshot,
          productNameSnapshot: line.productNameSnapshot,
          signedQuantity: line.quantity,
          quantityAfter: updatedProduct?.quantity,
          type: "reversal",
          reason: `Reversal of ${sale.receiptNumber}: ${body.reason}`,
          sourceSale: sale._id,
          actor: user!.id,
          actorNameSnapshot: user!.name,
        }], session ? { session } : undefined);
      }

      if (sale.customer) {
        await Customer.updateOne(
          { _id: sale.customer },
          { $inc: { totalSpentKobo: -sale.totalKobo, visitCount: -1 } },
          session ? { session } : undefined,
        );
      }

      return sale;
    });

    await recordActivity({
      actor: user,
      action: "sale.reverse",
      entityType: "Sale",
      entityId: String(updatedSale._id),
      summary: `Reversed sale ${updatedSale.receiptNumber}: ${body.reason}`,
    });

    return NextResponse.json({
      success: true,
      saleId: String(updatedSale._id),
      status: updatedSale.status,
      reversedAt: updatedSale.reversedAt,
      reversalReason: updatedSale.reversalReason,
    });
  } catch (error) {
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status?: number }).status) : 500;
    const message = error instanceof Error ? error.message : "Unable to reverse sale";
    return NextResponse.json({ error: message }, { status: status >= 400 && status < 600 ? status : 500 });
  }
}
