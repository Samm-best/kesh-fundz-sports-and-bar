import type { SessionUser } from "@/lib/auth";
import { ActivityLog } from "@/models/ActivityLog";

export async function recordActivity(params: {
  actor: SessionUser | null;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await ActivityLog.create({
      actor: params.actor?.id || undefined,
      actorName: params.actor?.name || "System",
      actorRole: params.actor?.role || "system",
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
      metadata: params.metadata || {},
    });
  } catch (err) {
    console.error("Failed to record activity log", err);
  }
}
