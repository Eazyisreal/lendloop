import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery, query, type QueryCtx } from "./_generated/server";
import { requireAdmin } from "./lib/access";
import { daysBetween, today } from "./lib/dates";
import { ensureDelivery } from "./lib/deliveries";
import { isOverdue } from "./lib/loanRules";

/** How long a run may hold a delivery before another run can take it over. */
const CLAIM_LEASE_MS = 2 * 60 * 1000;
const REMINDER_BATCH = 100;

const RECIPIENT: Record<Doc<"deliveries">["event"], "ownerId" | "borrowerId"> = {
  requested: "ownerId",
  cancelled: "ownerId",
  approved: "borrowerId",
  declined: "borrowerId",
  withdrawn: "borrowerId",
  returned: "borrowerId",
  overdue: "borrowerId",
};

/** Everything n8n is told about a loan. Add a field only if a message needs it. */
async function messageFields(ctx: QueryCtx, delivery: Doc<"deliveries">, loan: Doc<"loans">) {
  const recipient = await ctx.db.get(loan[RECIPIENT[delivery.event]]);
  const tool = await ctx.db.get(loan.toolId);
  return {
    deliveryId: delivery._id,
    event: delivery.event,
    recipientFirstName: recipient?.firstName ?? "Neighbour",
    toolName: tool?.name ?? "a tool",
    endDate: loan.endDate,
  };
}

export const loanEventMessage = internalQuery({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.db.get(deliveryId);
    const loan = delivery && (await ctx.db.get(delivery.loanId));
    if (!delivery || !loan || delivery.status === "sent") return null;
    return { ...(await messageFields(ctx, delivery, loan)), startDate: loan.startDate };
  },
});

/** One reminder per loan per day, however many times the workflow runs. */
export const prepareOverdueReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = today();
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", now))
      .collect();
    const reminders = [];
    for (const loan of overdue) {
      if (reminders.length === REMINDER_BATCH) break;
      const delivery = await ensureDelivery(ctx, {
        key: `overdue:${loan._id}:${now}`,
        kind: "overdue_reminder",
        loanId: loan._id,
        event: "overdue",
      });
      if (delivery.status === "sent") continue;
      reminders.push({
        ...(await messageFields(ctx, delivery, loan)),
        daysOverdue: daysBetween(loan.endDate, now),
      });
    }
    return reminders;
  },
});

/** Asks permission to send. Only one run at a time gets `proceed: true`. */
export const claimDelivery = internalMutation({
  args: { deliveryId: v.string(), runId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("deliveries", args.deliveryId);
    const delivery = id && (await ctx.db.get(id));
    if (!delivery) return null;
    if (delivery.status === "sent" || delivery.status === "skipped") {
      return { proceed: false, status: delivery.status };
    }

    const loan = await ctx.db.get(delivery.loanId);
    const stillTrue =
      delivery.kind === "overdue_reminder"
        ? loan && isOverdue(loan, today())
        : loan?.status === delivery.event;
    if (!stillTrue) {
      await ctx.db.patch(delivery._id, { status: "skipped", updatedAt: Date.now() });
      return { proceed: false, status: "skipped" as const };
    }

    const heldByOther =
      delivery.status === "sending" &&
      delivery.runId !== args.runId &&
      Date.now() - delivery.updatedAt < CLAIM_LEASE_MS;
    if (heldByOther) return { proceed: false, status: "sending" as const };

    await ctx.db.patch(delivery._id, {
      status: "sending",
      runId: args.runId,
      updatedAt: Date.now(),
    });
    return { proceed: true, status: "sending" as const };
  },
});

/** Safe to repeat: "sent" is final, and only the run holding the claim can fail it. */
export const completeDelivery = internalMutation({
  args: {
    deliveryId: v.string(),
    runId: v.string(),
    outcome: v.union(v.literal("sent"), v.literal("failed")),
  },
  handler: async (ctx, { deliveryId, runId, outcome }) => {
    const id = ctx.db.normalizeId("deliveries", deliveryId);
    const delivery = id && (await ctx.db.get(id));
    if (!delivery) return null;
    const isCurrentRun = delivery.runId === runId;
    if (delivery.status === "sending" && isCurrentRun) {
      await ctx.db.patch(delivery._id, { status: outcome, updatedAt: Date.now() });
      return { status: outcome };
    }
    return { status: delivery.status };
  },
});

export const giveUpOnDelivery = internalMutation({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.db.get(deliveryId);
    if (!delivery || delivery.status === "sent") return null;
    await ctx.db.patch(deliveryId, { status: "failed", updatedAt: Date.now() });
    await ctx.db.insert("automationFailures", {
      key: `dispatch:${deliveryId}`,
      workflow: "Request notification",
      step: "Convex could not reach n8n",
    });
    return null;
  },
});

export const recordFailure = internalMutation({
  args: { workflow: v.string(), step: v.string(), executionId: v.string() },
  handler: async (ctx, { workflow, step, executionId }) => {
    const key = `n8n:${executionId}`;
    const existing = await ctx.db
      .query("automationFailures")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (!existing) await ctx.db.insert("automationFailures", { key, workflow, step });
    return null;
  },
});

export const recentFailures = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("automationFailures").order("desc").take(20);
  },
});
