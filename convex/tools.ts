import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireAdmin, requireOwnTool, requireUser } from "./lib/access";
import { recordAudit } from "./lib/audit";
import { today } from "./lib/dates";
import { appError } from "./lib/errors";
import { settleLoan } from "./lib/loans";
import { category, condition } from "./schema";

const BOARD_LIMIT = 200;
const listingFields = { name: v.string(), category, condition, description: v.string() };

type Availability =
  | { state: "available" }
  | { state: "on_loan"; until: string }
  | { state: "overdue" };

function cleanListing<T extends { name: string; description: string }>(listing: T): T {
  const name = listing.name.trim();
  const description = listing.description.trim();
  if (name.length < 2 || name.length > 60) {
    throw appError("INVALID", "Give the tool a name between 2 and 60 characters.");
  }
  if (description.length > 300) {
    throw appError("INVALID", "Keep the description under 300 characters.");
  }
  return { ...listing, name, description };
}

function listingOf({ _id, name, category, condition, description }: Doc<"tools">) {
  return { _id, name, category, condition, description };
}

function approvedLoans(ctx: QueryCtx, tool: Doc<"tools">) {
  return ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "approved"))
    .collect();
}

async function availabilityOf(ctx: QueryCtx, tool: Doc<"tools">): Promise<Availability> {
  const now = today();
  const current = (await approvedLoans(ctx, tool)).filter((loan) => loan.startDate <= now);
  if (current.some((loan) => loan.endDate < now)) return { state: "overdue" };
  const loan = current[0];
  return loan ? { state: "on_loan", until: loan.endDate } : { state: "available" };
}

/** The only query that works without signing in: no ids, no owner, no description. */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_removed_category", (q) => q.eq("removed", false))
      .take(BOARD_LIMIT);
    const withState = await Promise.all(
      tools.map(async (tool) => ({ tool, availability: await availabilityOf(ctx, tool) })),
    );
    return withState
      .filter(({ availability }) => availability.state === "available")
      .map(({ tool }) => ({ name: tool.name, category: tool.category }));
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_removed_category", (q) => q.eq("removed", false))
      .take(BOARD_LIMIT);
    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          ...listingOf(tool),
          availability: await availabilityOf(ctx, tool),
          ownerFirstName: owner?.firstName ?? "Neighbour",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: tool.ownerId === user._id,
        };
      }),
    );
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner_removed", (q) => q.eq("ownerId", user._id).eq("removed", false))
      .take(BOARD_LIMIT);
    return await Promise.all(
      tools.map(async (tool) => ({
        ...listingOf(tool),
        availability: await availabilityOf(ctx, tool),
      })),
    );
  },
});

export const create = mutation({
  args: listingFields,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const toolId = await ctx.db.insert("tools", {
      ...cleanListing(args),
      ownerId: user._id,
      removed: false,
    });
    await recordAudit(ctx, { actorId: user._id, action: "tool.created", toolId });
    return toolId;
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...listingFields },
  handler: async (ctx, { toolId, ...listing }) => {
    const user = await requireUser(ctx);
    await requireOwnTool(ctx, user, toolId);
    await ctx.db.patch(toolId, cleanListing(listing));
    await recordAudit(ctx, { actorId: user._id, action: "tool.updated", toolId });
    return null;
  },
});

/** Owners remove their own listing, but not while a neighbour has the tool. */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    const tool = await requireOwnTool(ctx, user, toolId);
    if ((await approvedLoans(ctx, tool)).length > 0) {
      throw appError("CONFLICT", "This tool has an approved loan. Mark it returned or cancel it first.");
    }
    await takeDown(ctx, user, tool, "tool.removed");
    return null;
  },
});

/** Admins can remove any listing. A loan in progress stays open so it can be returned. */
export const removeAsAdmin = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const admin = await requireAdmin(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.removed) throw appError("NOT_FOUND", "This tool is no longer listed.");
    await takeDown(ctx, admin, tool, "tool.removed_by_admin");
    return null;
  },
});

async function takeDown(
  ctx: MutationCtx,
  actor: Doc<"users">,
  tool: Doc<"tools">,
  action: string,
) {
  await ctx.db.patch(tool._id, { removed: true });
  await recordAudit(ctx, { actorId: actor._id, action, toolId: tool._id });
  const waiting = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "requested"))
    .collect();
  for (const loan of waiting) await settleLoan(ctx, actor, loan, "declined");
}
