import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";

/** Every permission check in the app goes through this file. */

export async function findUser(ctx: QueryCtx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
}

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await findUser(ctx);
  if (!user) throw appError("UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

export async function requireAdmin(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw appError("FORBIDDEN", "Only an admin can do this.");
  return user;
}

export async function requireOwnTool(ctx: MutationCtx, user: Doc<"users">, toolId: Id<"tools">) {
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.removed) throw appError("NOT_FOUND", "This tool is no longer listed.");
  if (tool.ownerId !== user._id) {
    throw appError("FORBIDDEN", "You can only change your own listings.");
  }
  return tool;
}

/** A loan the user is not part of looks the same as one that does not exist. */
export async function requireLoanAs(
  ctx: MutationCtx,
  user: Doc<"users">,
  loanId: Id<"loans">,
  actor: "owner" | "borrower",
) {
  const loan = await ctx.db.get(loanId);
  const actorId = actor === "owner" ? loan?.ownerId : loan?.borrowerId;
  if (!loan || actorId !== user._id) throw appError("NOT_FOUND", "Loan not found.");
  return loan;
}
