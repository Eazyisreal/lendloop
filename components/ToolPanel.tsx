import type { Category } from "@/lib/labels";
import { shapeFor } from "@/lib/shapes";

type SilhouetteProps = { name: string; category: Category; out?: boolean };

export function Silhouette({ name, category, out = false }: SilhouetteProps) {
  const { solid, cut } = shapeFor(name, category);
  return (
    <svg className={out ? "shape shape-out" : "shape"} viewBox="-4 -4 104 104" aria-hidden="true">
      {out && <path className="outline" d={solid} />}
      <path className="solid" d={solid} />
      {!out && cut && <path className="cut" d={cut} />}
    </svg>
  );
}

type Props = SilhouetteProps & {
  /** Text on the tag left in the tool’s place. */
  tag?: string;
  late?: boolean;
};

/** One painted panel of the shadow board. When the tool is out, only its outline stays. */
export function ToolPanel({ tag, late = false, ...silhouette }: Props) {
  return (
    <div className={`paint paint-${silhouette.category}`}>
      <Silhouette {...silhouette} />
      {tag && <p className={late ? "tag tag-late" : "tag"}>{tag}</p>}
    </div>
  );
}
