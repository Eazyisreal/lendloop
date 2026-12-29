"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { availabilityTag } from "@/lib/format";
import { CATEGORIES, CONDITIONS } from "@/lib/labels";
import { ConfirmButton } from "./ConfirmButton";
import { Empty } from "./Empty";
import { Notice, type NoticeMessage } from "./Notice";
import { PageHeader } from "./PageHeader";
import { ToolForm } from "./ToolForm";
import { ToolPanel } from "./ToolPanel";

export function MyListings({ startOpen }: { startOpen: boolean }) {
  const tools = useQuery(api.tools.listMine);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const [open, setOpen] = useState<Id<"tools"> | "new" | null>(startOpen ? "new" : null);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);

  function show(form: Id<"tools"> | "new") {
    setNotice(null);
    setOpen(form);
  }
  function finish(text: string) {
    setOpen(null);
    setNotice({ text });
  }

  return (
    <>
      <PageHeader title="My listings" note="You approve every loan before a tool leaves.">
        {open !== "new" && (
          <button className="button" onClick={() => show("new")}>List a tool</button>
        )}
      </PageHeader>
      <Notice message={notice} />
      {open === "new" && (
        <section className="sheet" aria-label="List a tool">
          <ToolForm
            submitLabel="List this tool"
            onSubmit={create}
            onSaved={({ name }) => finish(`${name} is listed. Neighbours can see it now.`)}
            onCancel={() => setOpen(null)}
          />
        </section>
      )}

      {tools === undefined && <p role="status">Loading your tools…</p>}
      {tools?.length === 0 && open !== "new" && (
        <Empty title="You haven’t listed anything">
          <p>Start with the tool you use least.</p>
        </Empty>
      )}
      <ul className="rows">
        {tools?.map(({ _id, availability, ...listing }) => {
          const isIn = availability.state === "available";
          return (
            <li className="row" key={_id}>
              {open === _id ? (
                <ToolForm
                  initial={listing}
                  submitLabel="Save changes"
                  onSubmit={(changes) => update({ toolId: _id, ...changes })}
                  onSaved={({ name }) => finish(`Changes to ${name} saved.`)}
                  onCancel={() => setOpen(null)}
                />
              ) : (
                <>
                  <ToolPanel name={listing.name} category={listing.category} out={!isIn} />
                  <div className="row-main">
                    <h3>{listing.name}</h3>
                    <p className={`status status-${availability.state}`}>
                      {availabilityTag(availability) ?? "Free to borrow"}
                    </p>
                    <p className="muted">
                      {CATEGORIES[listing.category]} · {CONDITIONS[listing.condition]}
                    </p>
                    {listing.description && <p className="description">{listing.description}</p>}
                  </div>
                  {isIn ? (
                    <ConfirmButton
                      label="Remove"
                      question="Remove this tool?"
                      confirmLabel="Remove"
                      backLabel="Keep it"
                      danger
                      action={async () => {
                        await remove({ toolId: _id });
                        finish(`${listing.name} removed.`);
                      }}
                    >
                      <button className="button button-quiet" onClick={() => show(_id)}>Edit</button>
                    </ConfirmButton>
                  ) : (
                    <div className="actions">
                      <button className="button button-quiet" onClick={() => show(_id)}>Edit</button>
                      <Link className="button button-quiet" href="/incoming">See the loan</Link>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
