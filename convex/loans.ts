import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireAdmin, requireLoanAs, requireUser } from "./lib/access";
import { recordAudit } from "./lib/audit";
import { today } from "./lib/dates";
import { queueLoanEvent } from "./lib/deliveries";
import { appError } from "./lib/errors";
import { settleLoan } from "./lib/loans";
import { assertRightTime, assertValidRange, blocks, isOverdue, TRANSITIONS } from "./lib/loanRules";

const MAX_OPEN_REQUESTS = 10;
const LIST_LIMIT = 100;

async function firstNameOf(ctx: QueryCtx, userId: Doc<"users">["_id"]) {
  return (await ctx.db.get(userId))?.firstName ?? "Neighbour";
}

async function describeLoan(ctx: QueryCtx, loan: Doc<"loans">) {
  const tool = await ctx.db.get(loan.toolId);
  const deliveries = await ctx.db
    .query("deliveries")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .order("desc")
    .take(5);
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed tool",
    category: tool?.category ?? ("other" as const),
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    overdue: isOverdue(loan, today()),
    ownerFirstName: await firstNameOf(ctx, loan.ownerId),
    borrowerFirstName: await firstNameOf(ctx, loan.borrowerId),
    activity: deliveries.map(({ _id, event, status, updatedAt }) => ({
      _id,
      event,
      status,
      updatedAt,
    })),
  };
}

async function assertFree(ctx: MutationCtx, loan: Pick<Doc<"loans">, "toolId" | "startDate" | "endDate">) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId).eq("status", "approved"))
    .collect();
  if (approved.some((other) => blocks(other, loan, today()))) {
    throw appError("CONFLICT", "The tool is already lent out on some of those dates.");
  }
}

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const user = await requireUser(ctx);
    assertValidRange({ startDate, endDate }, today());

    const tool = await ctx.db.get(toolId);
    if (!tool || tool.removed) throw appError("NOT_FOUND", "This tool is no longer listed.");
    if (tool.ownerId === user._id) throw appError("INVALID", "This is your own tool.");

    const open = await ctx.db
      .query("loans")
      .withIndex("by_borrower_status", (q) =>
        q.eq("borrowerId", user._id).eq("status", "requested"),
      )
      .take(MAX_OPEN_REQUESTS);
    if (open.some((loan) => loan.toolId === toolId)) {
      throw appError("CONFLICT", "You already have a request waiting for this tool.");
    }
    if (open.length === MAX_OPEN_REQUESTS) {
      throw appError("CONFLICT", "You have 10 requests waiting. Cancel one to ask again.");
    }
    await assertFree(ctx, { toolId, startDate, endDate });

    const loanId = await ctx.db.insert("loans", {
      toolId,
      ownerId: tool.ownerId,
      borrowerId: user._id,
      startDate,
      endDate,
      status: "requested",
    });
    await recordAudit(ctx, { actorId: user._id, action: "loan.requested", loanId });
    await queueLoanEvent(ctx, loanId, "requested");
    return loanId;
  },
});

export const act = mutation({
  args: {
    loanId: v.id("loans"),
    action: v.union(
      v.literal("approve"),
      v.literal("decline"),
      v.literal("cancel"),
      v.literal("withdraw"),
      v.literal("return"),
    ),
  },
  handler: async (ctx, { loanId, action }) => {
    const user = await requireUser(ctx);
    const transition = TRANSITIONS[action];
    const loan = await requireLoanAs(ctx, user, loanId, transition.actor);
    if (loan.status !== transition.from) {
      throw appError("CONFLICT", `This loan is already ${loan.status}.`);
    }
    assertRightTime(action, loan, today());
    if (action === "approve") await assertFree(ctx, loan);
    await settleLoan(ctx, user, loan, transition.to);
    return null;
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower_status", (q) => q.eq("borrowerId", user._id))
      .collect();
    const newest = loans.sort((a, b) => b._creationTime - a._creationTime).slice(0, LIST_LIMIT);
    return await Promise.all(newest.map((loan) => describeLoan(ctx, loan)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(LIST_LIMIT);
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan)));
  },
});

export const listForAdmin = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const result = await ctx.db.query("loans").order("desc").paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map((loan) => describeLoan(ctx, loan))),
    };
  },
});
