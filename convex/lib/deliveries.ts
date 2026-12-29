import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { LoanStatus } from "./loanRules";

type NewDelivery = Pick<Doc<"deliveries">, "key" | "kind" | "loanId" | "event">;

/** Returns the delivery for this key, creating it only the first time. */
export async function ensureDelivery(ctx: MutationCtx, delivery: NewDelivery) {
  const existing = await ctx.db
    .query("deliveries")
    .withIndex("by_key", (q) => q.eq("key", delivery.key))
    .unique();
  if (existing) return existing;
  const id = await ctx.db.insert("deliveries", {
    ...delivery,
    status: "pending",
    updatedAt: Date.now(),
  });
  return (await ctx.db.get(id))!;
}

/**
 * Saves the event in the same transaction as the loan change, then calls n8n
 * after it commits. If n8n is down, the event is still there to retry.
 */
export async function queueLoanEvent(ctx: MutationCtx, loanId: Id<"loans">, event: LoanStatus) {
  const delivery = await ensureDelivery(ctx, {
    key: `loan:${loanId}:${event}`,
    kind: "loan_event",
    loanId,
    event,
  });
  await ctx.scheduler.runAfter(0, internal.dispatch.sendLoanEvent, {
    deliveryId: delivery._id,
    attempt: 0,
  });
}
