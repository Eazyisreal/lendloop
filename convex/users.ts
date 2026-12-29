import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { findUser, requireAdmin } from "./lib/access";
import { recordAudit } from "./lib/audit";
import { appError } from "./lib/errors";
import { role } from "./schema";

const FALLBACK_NAME = "Neighbour";

/** Creates the profile on first sign-in. Clerk keeps the email; we never copy it. */
export const ensureCurrent = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw appError("UNAUTHENTICATED", "Sign in to continue.");

    const firstName = (identity.givenName ?? identity.name?.split(" ")[0] ?? "")
      .trim()
      .slice(0, 40);

    const existing = await findUser(ctx);
    if (existing) {
      if (firstName && existing.firstName !== firstName) {
        await ctx.db.patch(existing._id, { firstName });
      }
      return null;
    }
    await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      firstName: firstName || FALLBACK_NAME,
      role: "user",
      trustedLender: false,
    });
    return null;
  },
});

export const current = query({
  args: {},
  handler: async (ctx) => {
    const user = await findUser(ctx);
    return user && { firstName: user.firstName, role: user.role };
  },
});

export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users: Doc<"users">[] = await ctx.db.query("users").take(200);
    return users.map(({ _id, firstName, role, trustedLender }) => ({
      _id,
      firstName,
      role,
      trustedLender,
    }));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    const admin = await requireAdmin(ctx);
    if (!(await ctx.db.get(userId))) throw appError("NOT_FOUND", "Neighbour not found.");
    await ctx.db.patch(userId, { trustedLender: trusted });
    await recordAudit(ctx, {
      actorId: admin._id,
      action: trusted ? "lender.trusted" : "lender.untrusted",
      subjectId: userId,
    });
    return null;
  },
});

/**
 * Internal, so no browser can reach it. Run it from the Convex CLI or dashboard:
 * npx convex run users:setRole '{"clerkUserId":"user_...","role":"admin"}'
 */
export const setRole = internalMutation({
  args: { clerkUserId: v.string(), role },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_user", (q) => q.eq("clerkUserId", args.clerkUserId))
      .unique();
    if (!user) throw appError("NOT_FOUND", "This person has not signed in to LendLoop yet.");
    await ctx.db.patch(user._id, { role: args.role });
    return null;
  },
});
