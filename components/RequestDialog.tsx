"use client";

import { useMutation } from "convex/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { addDays, daysBetween, today } from "@/convex/lib/dates";
import { MAX_LOAN_DAYS } from "@/convex/lib/loanRules";
import { availabilityTag, countDays, formatRange, type Availability } from "@/lib/format";
import { useSubmit } from "@/lib/useSubmit";
import type { BoardTool } from "./ToolBoard";
import { ToolPanel } from "./ToolPanel";

/** The first day the server would accept. A late tool blocks today. */
function firstFreeDay(availability: Availability): string {
  if (availability.state === "available") return today();
  return addDays(availability.state === "overdue" ? today() : availability.until, 1);
}

export function RequestDialog({ tool, onClose }: { tool: BoardTool; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [firstDay] = useState(() => firstFreeDay(tool.availability));
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(firstDay);
  const [sent, setSent] = useState(false);
  const request = useMutation(api.loans.request);
  const { pending, error, submit } = useSubmit();
  const days = daysBetween(startDate, endDate) + 1;
  const { state } = tool.availability;

  useEffect(() => dialog.current?.showModal(), []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSent(await submit(() => request({ toolId: tool._id, startDate, endDate })));
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="request-title">
      <ToolPanel
        name={tool.name}
        category={tool.category}
        out={state !== "available"}
        tag={availabilityTag(tool.availability)}
        late={state === "overdue"}
      />
      <h2 id="request-title">{sent ? "Request sent" : `Borrow: ${tool.name}`}</h2>
      {sent ? (
        <>
          <p role="status">
            {tool.ownerFirstName} needs to approve {formatRange(startDate, endDate)}. Nothing is
            booked yet.
          </p>
          <div className="actions">
            <Link className="button" href="/requests" autoFocus>See my requests</Link>
            <button className="button button-quiet" onClick={() => dialog.current?.close()}>
              Done
            </button>
          </div>
        </>
      ) : (
        <form className="form" onSubmit={onSubmit}>
          {state === "on_loan" && <p className="wide">You can ask for dates after this loan ends.</p>}
          {state === "overdue" && (
            <p className="wide">This tool is late coming back, so your dates may slip.</p>
          )}
          <label>
            First day
            <input
              type="date"
              required
              min={firstDay}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (e.target.value > endDate) setEndDate(e.target.value);
              }}
            />
          </label>
          <label>
            Last day
            <input
              type="date"
              required
              min={startDate}
              max={startDate && addDays(startDate, MAX_LOAN_DAYS - 1)}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
          <p className="muted wide">
            {days > 0 && `${countDays(days)}. `}
            {tool.ownerFirstName} has to approve it first.
          </p>
          {error && <p className="error wide" role="alert">{error}</p>}
          <div className="actions wide">
            <button className="button" disabled={pending}>Send request</button>
            <button
              type="button"
              className="button button-quiet"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
