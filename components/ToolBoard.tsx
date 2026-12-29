"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { availabilityTag } from "@/lib/format";
import { CONDITIONS } from "@/lib/labels";
import { ConfirmButton } from "./ConfirmButton";
import { Empty } from "./Empty";
import { PageHeader } from "./PageHeader";
import { RequestDialog } from "./RequestDialog";
import { type Filter, ToolFinder } from "./ToolFinder";
import { ToolPanel } from "./ToolPanel";

export type BoardTool = FunctionReturnType<typeof api.tools.list>[number];

const NO_FILTER: Filter = { search: "", category: "" };

/** Tools you can borrow today come first, your own come last. */
function boardOrder(tool: BoardTool): number {
  if (tool.isMine) return 2;
  return tool.availability.state === "available" ? 0 : 1;
}

export function ToolBoard() {
  const [filter, setFilter] = useState(NO_FILTER);
  const [asking, setAsking] = useState<BoardTool | null>(null);
  const tools = useQuery(api.tools.list);
  const requests = useQuery(api.loans.myRequests);
  const isAdmin = useQuery(api.users.current)?.role === "admin";

  const requested = new Set(
    requests?.filter((loan) => loan.status === "requested").map((loan) => loan.toolId),
  );
  const words = filter.search.trim().toLowerCase();
  const shown = tools
    ?.filter((tool) => !filter.category || tool.category === filter.category)
    .filter((tool) => `${tool.name} ${tool.description}`.toLowerCase().includes(words))
    .sort((a, b) => boardOrder(a) - boardOrder(b));

  const free = shown?.filter((tool) => boardOrder(tool) === 0).length;

  return (
    <>
      <PageHeader title="What do you need to borrow?">
        <ToolFinder
          filter={filter}
          onChange={setFilter}
          count={(category) =>
            tools?.filter((tool) => !category || tool.category === category).length
          }
        />
      </PageHeader>
      {tools === undefined && <p role="status">Loading tools…</p>}
      {tools?.length === 0 && (
        <Empty title="No tools yet">
          <p>Got one you rarely use? A neighbour might need it this weekend.</p>
          <Link className="button" href="/listings">List a tool</Link>
        </Empty>
      )}
      {tools !== undefined && tools.length > 0 && shown?.length === 0 && (
        <Empty title="No tools match">
          <button
            className="button button-quiet"
            onClick={() => setFilter(NO_FILTER)}
          >
            Clear search and category
          </button>
        </Empty>
      )}
      {shown !== undefined && shown.length > 0 && (
        <p className="results" role="status">
          {shown.length === 1 ? "1 tool" : `${shown.length} tools`}, {free} free to borrow now
        </p>
      )}
      <ul className="board">
        {shown?.map((tool) => (
          <BoardCard
            key={tool._id}
            tool={tool}
            requested={requested.has(tool._id)}
            isAdmin={isAdmin}
            onAsk={() => setAsking(tool)}
          />
        ))}
      </ul>
      {asking && <RequestDialog tool={asking} onClose={() => setAsking(null)} />}
    </>
  );
}

type CardProps = { tool: BoardTool; requested: boolean; isAdmin: boolean; onAsk: () => void };

function BoardCard({ tool, requested, isAdmin, onAsk }: CardProps) {
  const removeAsAdmin = useMutation(api.tools.removeAsAdmin);
  const isIn = tool.availability.state === "available";

  const borrow = requested ? (
    <Link className="button button-quiet" href="/requests">Requested</Link>
  ) : (
    <button className={isIn ? "button" : "button button-quiet"} onClick={onAsk}>
      {isIn ? "Ask to borrow" : "Ask for later dates"}
    </button>
  );

  return (
    <li className="tool">
      <ToolPanel
        name={tool.name}
        category={tool.category}
        out={!isIn}
        tag={availabilityTag(tool.availability)}
        late={tool.availability.state === "overdue"}
      />
      <div className="tool-text">
        <h3>{tool.name}</h3>
        <p className="muted">
          {tool.isMine ? "Yours" : `${tool.ownerFirstName}’s`} · {CONDITIONS[tool.condition]}
        </p>
        {tool.ownerTrusted && <p className="trusted">Trusted Lender</p>}
        {tool.description && <p className="description">{tool.description}</p>}
      </div>
      {tool.isMine && <Link className="button button-quiet" href="/listings">Manage</Link>}
      {!tool.isMine && !isAdmin && borrow}
      {!tool.isMine && isAdmin && (
        <ConfirmButton
          label="Remove"
          question="Remove this listing?"
          confirmLabel="Remove"
          backLabel="Keep it"
          danger
          action={() => removeAsAdmin({ toolId: tool._id })}
        >
          {borrow}
        </ConfirmButton>
      )}
    </li>
  );
}
