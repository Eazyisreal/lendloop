"use client";

import { type Preloaded, usePreloadedQuery } from "convex/react";
import type { api } from "@/convex/_generated/api";
import { CATEGORIES } from "@/lib/labels";
import { Empty } from "./Empty";
import { ToolPanel } from "./ToolPanel";

export function PublicBoard({ preloaded }: { preloaded: Preloaded<typeof api.tools.listPublic> }) {
  const tools = usePreloadedQuery(preloaded);
  if (tools.length === 0) {
    return (
      <Empty title="No tools are free right now">
        <p>Sign in to list one of yours, or check back soon.</p>
      </Empty>
    );
  }
  return (
    <ul className="board">
      {tools.map((tool, index) => (
        <li className="tool" key={index}>
          <ToolPanel name={tool.name} category={tool.category} />
          <div className="tool-text">
            <h3>{tool.name}</h3>
            <p className="muted">{CATEGORIES[tool.category]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
