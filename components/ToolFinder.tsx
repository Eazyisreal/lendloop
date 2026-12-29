import { CATEGORIES, type Category } from "@/lib/labels";
import { Icon } from "./Icon";
import { Silhouette } from "./ToolPanel";

export type Filter = { search: string; category: Category | "" };

type Props = {
  filter: Filter;
  onChange: (filter: Filter) => void;
  /** How many tools are in a category, or in all of them. */
  count: (category: Category | "") => number | undefined;
};

export function ToolFinder({ filter, onChange, count }: Props) {
  const tiles = ["", ...Object.keys(CATEGORIES)] as (Category | "")[];
  return (
    <search className="finder">
      <label className="search">
        <Icon name="search" />
        <span className="visually-hidden">Search tools</span>
        <input
          type="search"
          placeholder="Try “ladder” or “drill”"
          value={filter.search}
          onChange={(e) => onChange({ ...filter, search: e.target.value })}
        />
      </label>
      <div className="tiles" role="group" aria-label="Category">
        {tiles.map((category) => (
          <button
            key={category}
            aria-pressed={filter.category === category}
            onClick={() => onChange({ ...filter, category })}
          >
            <span className={category ? `chip paint-${category}` : "chip"}>
              {category ? <Silhouette name="" category={category} /> : <Icon name="board" />}
            </span>
            <span className="tile-label">{category ? CATEGORIES[category] : "All tools"}</span>
            <span className="tile-count">{count(category)}</span>
          </button>
        ))}
      </div>
    </search>
  );
}
