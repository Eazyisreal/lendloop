import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const role = v.union(v.literal("admin"), v.literal("user"));

export const category = v.union(
  v.literal("power-tools"),
  v.literal("hand-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const condition = v.union(
  v.literal("like-new"),
  v.literal("good"),
  v.literal("worn"),
);

export const loanStatus = v.union(
  v.literal("requested"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("withdrawn"),
  v.literal("returned"),
);

export const deliveryStatus = v.union(
  v.literal("pending"),
  v.literal("sending"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("skipped"),
);

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    clerkUserId: v.string(),
    firstName: v.string(),
    role,
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_clerk_user", ["clerkUserId"]),

  // Listings are soft-deleted so past loans keep the name of the tool.
  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
    removed: v.boolean(),
  })
    .index("by_removed_category", ["removed", "category"])
    .index("by_owner_removed", ["ownerId", "removed"]),

  // Dates are ISO calendar days (YYYY-MM-DD, UTC), so they sort and compare as strings.
  loans: defineTable({
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_owner", ["ownerId"])
    .index("by_borrower_status", ["borrowerId", "status"])
    .index("by_status_end", ["status", "endDate"]),

  // One row per message n8n must send. `key` makes creating it idempotent.
  deliveries: defineTable({
    key: v.string(),
    kind: v.union(v.literal("loan_event"), v.literal("overdue_reminder")),
    loanId: v.id("loans"),
    event: v.union(loanStatus, v.literal("overdue")),
    status: deliveryStatus,
    runId: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_loan", ["loanId"]),

  automationFailures: defineTable({
    key: v.string(),
    workflow: v.string(),
    step: v.string(),
  }).index("by_key", ["key"]),

  auditLog: defineTable({
    actorId: v.id("users"),
    action: v.string(),
    toolId: v.optional(v.id("tools")),
    loanId: v.optional(v.id("loans")),
    subjectId: v.optional(v.id("users")),
  }),
});
