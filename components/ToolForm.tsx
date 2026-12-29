"use client";

import { useState } from "react";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/lib/labels";
import { useSubmit } from "@/lib/useSubmit";
import { ToolPanel } from "./ToolPanel";

export type Listing = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const EMPTY: Listing = { name: "", category: "power-tools", condition: "good", description: "" };

type Props = {
  initial?: Listing;
  submitLabel: string;
  onSubmit: (listing: Listing) => Promise<unknown>;
  onSaved: (listing: Listing) => void;
  onCancel: () => void;
};

export function ToolForm({ initial = EMPTY, submitLabel, onSubmit, onSaved, onCancel }: Props) {
  const [listing, setListing] = useState(initial);
  const { pending, error, submit } = useSubmit();
  const change = (fields: Partial<Listing>) => setListing({ ...listing, ...fields });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (await submit(() => onSubmit(listing))) onSaved(listing);
  }

  return (
    <form className="form form-tool" onSubmit={handleSubmit}>
      <ToolPanel name={listing.name} category={listing.category} />
      <label>
        Name
        <input
          required
          autoFocus
          minLength={2}
          maxLength={60}
          placeholder="Cordless drill"
          value={listing.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <label>
        Category
        <select
          value={listing.category}
          onChange={(e) => change({ category: e.target.value as Category })}
        >
          {Object.entries(CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label>
        Condition
        <select
          value={listing.condition}
          onChange={(e) => change({ condition: e.target.value as Condition })}
        >
          {Object.entries(CONDITIONS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="wide">
        Description
        <textarea
          rows={2}
          maxLength={300}
          placeholder="What’s included, and anything to know before using it"
          value={listing.description}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>
      {error && <p className="error wide" role="alert">{error}</p>}
      <div className="actions wide">
        <button className="button" disabled={pending}>{submitLabel}</button>
        <button type="button" className="button button-quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
