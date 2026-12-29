"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { today } from "@/convex/lib/dates";
import type { LoanAction } from "@/convex/lib/loanRules";
import { formatRange, overdueText, timeAgo } from "@/lib/format";
import { describeDelivery, LOAN_STATUS } from "@/lib/labels";
import { useSubmit } from "@/lib/useSubmit";
import { ConfirmButton } from "./ConfirmButton";
import { ToolPanel } from "./ToolPanel";

export type Loan = FunctionReturnType<typeof api.loans.incoming>[number];
type Viewer = "owner" | "borrower" | "admin";

function statusText(loan: Loan, viewer: Viewer): string {
  if (loan.overdue) return overdueText(loan.endDate);
  if (loan.status === "requested" && viewer === "owner") return "Waiting for your answer";
  return LOAN_STATUS[loan.status];
}

function people(loan: Loan, viewer: Viewer): string {
  if (viewer === "owner") return `For ${loan.borrowerFirstName}`;
  if (viewer === "borrower") return `From ${loan.ownerFirstName}`;
  return `${loan.ownerFirstName} to ${loan.borrowerFirstName}`;
}

/** Admins see every automation step. Neighbours only need the latest message. */
function visibleActivity(loan: Loan, viewer: Viewer) {
  if (viewer === "admin") return loan.activity;
  return loan.activity.filter((item) => item.status !== "skipped").slice(0, 1);
}

type Props = { loan: Loan; viewer: Viewer; onDone?: (text: string) => void };

export function LoanRow({ loan, viewer, onDone }: Props) {
  const mutate = useMutation(api.loans.act);
  const { pending, error, submit } = useSubmit();
  const started = loan.startDate <= today();
  const activity = visibleActivity(loan, viewer);

  async function act(action: LoanAction, done: string) {
    await mutate({ loanId: loan._id, action });
    onDone?.(done);
  }

  return (
    <li className="row">
      <ToolPanel
        name={loan.toolName}
        category={loan.category}
        out={loan.status === "approved" && started}
      />
      <div className="row-main">
        <h3>{loan.toolName}</h3>
        <p className={`status status-${loan.overdue ? "overdue" : loan.status}`}>
          {statusText(loan, viewer)}
        </p>
        <p>
          {people(loan, viewer)}, {formatRange(loan.startDate, loan.endDate)}
        </p>
        {activity.length > 0 && (
          <ul className="activity" aria-label="Messages sent">
            {activity.map((item) => (
              <li key={item._id}>
                {describeDelivery(item)} {item.status !== "pending" && timeAgo(item.updatedAt)}
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      {viewer === "owner" && loan.status === "requested" && (
        <ConfirmButton
          label="Decline"
          question={`Decline ${loan.borrowerFirstName}’s request?`}
          confirmLabel="Decline"
          backLabel="Go back"
          danger
          action={() => act("decline", `Declined. ${loan.borrowerFirstName} will be told.`)}
        >
          <button
            className="button"
            disabled={pending}
            onClick={() =>
              submit(() =>
                act(
                  "approve",
                  `Approved. ${loan.borrowerFirstName} has the ${loan.toolName} for ${formatRange(loan.startDate, loan.endDate)}.`,
                ),
              )
            }
          >
            Approve
          </button>
        </ConfirmButton>
      )}
      {viewer === "owner" && loan.status === "approved" && !started && (
        <ConfirmButton
          label="Cancel loan"
          question={`Cancel ${loan.borrowerFirstName}’s loan?`}
          confirmLabel="Cancel loan"
          backLabel="Keep it"
          danger
          action={() => act("withdraw", `Loan cancelled. ${loan.borrowerFirstName} will be told.`)}
        />
      )}
      {viewer === "owner" && loan.status === "approved" && started && (
        <ConfirmButton
          label="Mark returned"
          question="Is it back with you?"
          confirmLabel="Yes, it’s back"
          backLabel="Not yet"
          action={() => act("return", `${loan.toolName} marked returned.`)}
        />
      )}
      {viewer === "borrower" && loan.status === "requested" && (
        <button
          className="button button-quiet"
          disabled={pending}
          onClick={() => submit(() => act("cancel", `Request for ${loan.toolName} cancelled.`))}
        >
          Cancel request
        </button>
      )}
    </li>
  );
}
