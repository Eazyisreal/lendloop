import type { Doc } from "../_generated/dataModel";
import { daysBetween, isCalendarDay } from "./dates";
import { appError } from "./errors";

export type LoanStatus = Doc<"loans">["status"];
export type LoanAction = "approve" | "decline" | "cancel" | "withdraw" | "return";
type DateRange = { startDate: string; endDate: string };

export const MAX_LOAN_DAYS = 30;

/** The whole loan lifecycle: who may do what, and from which status. */
export const TRANSITIONS: Record<
  LoanAction,
  { from: LoanStatus; to: LoanStatus; actor: "owner" | "borrower" }
> = {
  approve: { from: "requested", to: "approved", actor: "owner" },
  decline: { from: "requested", to: "declined", actor: "owner" },
  cancel: { from: "requested", to: "cancelled", actor: "borrower" },
  withdraw: { from: "approved", to: "withdrawn", actor: "owner" },
  return: { from: "approved", to: "returned", actor: "owner" },
};

export function assertValidRange({ startDate, endDate }: DateRange, today: string) {
  if (!isCalendarDay(startDate) || !isCalendarDay(endDate)) {
    throw appError("INVALID", "Choose a start and an end date.");
  }
  if (startDate < today) throw appError("INVALID", "The start date is in the past.");
  if (endDate < startDate) throw appError("INVALID", "The end date is before the start date.");
  if (daysBetween(startDate, endDate) >= MAX_LOAN_DAYS) {
    throw appError("INVALID", `Loans can last ${MAX_LOAN_DAYS} days at most.`);
  }
}

/** Before the first day the owner can only withdraw. From then on the tool has to come back. */
export function assertRightTime(action: LoanAction, { startDate }: DateRange, today: string) {
  const started = startDate <= today;
  if (action === "withdraw" && started) {
    throw appError("CONFLICT", "This loan has started. Mark the tool returned when it is back.");
  }
  if (action === "return" && !started) {
    throw appError("CONFLICT", "This loan hasn’t started. Cancel it instead.");
  }
}

export function isOverdue(loan: Pick<Doc<"loans">, "status" | "endDate">, today: string) {
  return loan.status === "approved" && loan.endDate < today;
}

/**
 * True when an approved loan blocks the requested dates. An overdue loan runs
 * until today, because the tool has not come back yet.
 */
export function blocks(approved: DateRange, requested: DateRange, today: string) {
  const effectiveEnd = approved.endDate < today ? today : approved.endDate;
  return approved.startDate <= requested.endDate && requested.startDate <= effectiveEnd;
}
