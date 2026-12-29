"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Empty } from "./Empty";
import { type Loan, LoanRow } from "./LoanRow";
import { PageHeader } from "./PageHeader";
import { Notice, type NoticeMessage } from "./Notice";

const VIEWS = {
  borrower: {
    title: "My requests",
    note: "Tools you’ve asked your neighbours for.",
    query: api.loans.myRequests,
    waiting: "Waiting for an answer",
    emptyTitle: "You haven’t asked for anything yet",
    emptyText: "Find a tool and choose your dates.",
    link: { href: "/tools", label: "See the tools" },
  },
  owner: {
    title: "Incoming requests",
    note: "Requests for your tools, and who has them now.",
    query: api.loans.incoming,
    waiting: "Waiting for your answer",
    emptyTitle: "No requests yet",
    emptyText: "They appear here when a neighbour asks for one of your tools.",
    link: { href: "/listings", label: "See my listings" },
  },
};

export function LoanList({ viewer }: { viewer: keyof typeof VIEWS }) {
  const view = VIEWS[viewer];
  const loans = useQuery(view.query);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);

  const groups: { title: string; includes: (loan: Loan) => boolean }[] = [
    { title: "Overdue", includes: (loan) => loan.overdue },
    { title: view.waiting, includes: (loan) => loan.status === "requested" },
    { title: "Approved", includes: (loan) => loan.status === "approved" && !loan.overdue },
    {
      title: "Finished",
      includes: (loan) => loan.status !== "requested" && loan.status !== "approved",
    },
  ];

  return (
    <>
      <PageHeader title={view.title} note={view.note} />
      <Notice message={notice} />
      {loans === undefined && <p role="status">Loading…</p>}
      {loans?.length === 0 && (
        <Empty title={view.emptyTitle}>
          <p>{view.emptyText}</p>
          <Link className="button" href={view.link.href}>{view.link.label}</Link>
        </Empty>
      )}
      {groups.map(({ title, includes }) => {
        const matching = loans?.filter(includes) ?? [];
        if (matching.length === 0) return null;
        return (
          <section key={title}>
            <h2>{title}</h2>
            <ul className="rows">
              {matching.map((loan) => (
                <LoanRow
                  key={loan._id}
                  loan={loan}
                  viewer={viewer}
                  onDone={(text) => setNotice({ text })}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
