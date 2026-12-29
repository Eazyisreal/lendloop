import type { Doc } from "@/convex/_generated/dataModel";

export type Category = Doc<"tools">["category"];
export type Condition = Doc<"tools">["condition"];
type Delivery = Pick<Doc<"deliveries">, "event" | "status">;

export const CATEGORIES: Record<Category, string> = {
  "power-tools": "Power tools",
  "hand-tools": "Hand tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const CONDITIONS: Record<Condition, string> = {
  "like-new": "Like new",
  good: "Good",
  worn: "Worn, works fine",
};

export const LOAN_STATUS: Record<Doc<"loans">["status"], string> = {
  requested: "Waiting for an answer",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  withdrawn: "Cancelled by the lender",
  returned: "Returned",
};

const MESSAGE: Record<Delivery["event"], string> = {
  requested: "Request notice",
  approved: "Approval notice",
  declined: "Decline notice",
  cancelled: "Cancellation notice",
  withdrawn: "Cancellation notice",
  returned: "Return notice",
  overdue: "Reminder",
};

const DELIVERY: Record<Delivery["status"], string> = {
  pending: "waiting to send",
  sending: "sending",
  sent: "sent",
  failed: "could not be sent",
  skipped: "not needed",
};

export function describeDelivery({ event, status }: Delivery): string {
  return `${MESSAGE[event]} ${DELIVERY[status]}`;
}
