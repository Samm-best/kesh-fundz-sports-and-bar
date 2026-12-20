import mongoose, { type ClientSession } from "mongoose";

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? Number((error as { code?: number }).code) : undefined;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 20 ||
    msg.includes("Transaction numbers are only allowed on a replica set") ||
    msg.includes("transactions are not supported")
  );
}

/**
 * Executes work inside a MongoDB transaction when running against a replica set / Atlas,
 * and falls back to non-session execution (with caller-supplied compensating rollback)
 * when connected to a standalone MongoDB instance.
 */
export async function runWithOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>,
  compensate?: () => Promise<void>,
): Promise<T> {
  const session = await mongoose.connection.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      try {
        return await work(null);
      } catch (innerError) {
        if (compensate) {
          await compensate().catch((compErr) => console.error("Compensation failed", compErr));
        }
        throw innerError;
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
