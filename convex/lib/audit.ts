import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

type AuditEntry = Omit<Doc<"auditLog">, "_id" | "_creationTime">;

export async function recordAudit(ctx: MutationCtx, entry: AuditEntry) {
  await ctx.db.insert("auditLog", entry);
}
