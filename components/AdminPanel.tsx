"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { timeAgo } from "@/lib/format";
import { useSubmit } from "@/lib/useSubmit";
import { LoanRow } from "./LoanRow";
import { PageHeader } from "./PageHeader";

function Failures() {
  const failures = useQuery(api.automation.recentFailures);
  return (
    <section>
      <h2>Automation problems</h2>
      {failures?.length === 0 && <p className="muted">No failed runs.</p>}
      <ul className="rows">
        {failures?.map((failure) => (
          <li className="row error" key={failure._id}>
            {failure.workflow} stopped at “{failure.step}” {timeAgo(failure._creationTime)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Lenders() {
  const people = useQuery(api.users.listForAdmin);
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { pending, error, submit } = useSubmit();
  return (
    <section>
      <h2>Neighbours</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="rows">
        {people?.map(({ _id, firstName, trustedLender }) => (
          <li className="row" key={_id}>
            <div className="row-main">
              {firstName}
              {trustedLender && <span className="trusted">Trusted Lender</span>}
            </div>
            <button
              className="button button-quiet"
              disabled={pending}
              onClick={() => submit(() => setTrusted({ userId: _id, trusted: !trustedLender }))}
            >
              {trustedLender ? "Remove trusted mark" : "Mark as Trusted Lender"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AllLoans() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.loans.listForAdmin,
    {},
    { initialNumItems: 20 },
  );
  return (
    <section>
      <h2>All loans</h2>
      {status !== "LoadingFirstPage" && results.length === 0 && (
        <p className="muted">No loans yet.</p>
      )}
      <ul className="rows">
        {results.map((loan) => <LoanRow key={loan._id} loan={loan} viewer="admin" />)}
      </ul>
      {status === "CanLoadMore" && (
        <button className="button button-quiet" onClick={() => loadMore(20)}>Show more</button>
      )}
    </section>
  );
}

export function AdminPanel() {
  const user = useQuery(api.users.current);
  if (!user) return null;
  if (user.role !== "admin") return <p>Only admins can open this page.</p>;
  return (
    <>
      <PageHeader title="Admin" note="To remove a listing, use “Remove” on the Tools page." />
      <Failures />
      <Lenders />
      <AllLoans />
    </>
  );
}
