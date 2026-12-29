import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { recordAudit } from "./audit";
import { queueLoanEvent } from "./deliveries";
import type { LoanStatus } from "./loanRules";

/** Moves a loan to its next status, records who did it and queues the notification. */
export async function settleLoan(
  ctx: MutationCtx,
  actor: Doc<"users">,
  loan: Doc<"loans">,
  status: LoanStatus,
) {
  await ctx.db.patch(loan._id, { status });
  await recordAudit(ctx, { actorId: actor._id, action: `loan.${status}`, loanId: loan._id });
  await queueLoanEvent(ctx, loan._id, status);
}
