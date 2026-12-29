type Props = { title: string; note?: string; children?: React.ReactNode };

/** The dark pegboard band at the top of every page. */
export function PageHeader({ title, note, children }: Props) {
  return (
    <div className="band">
      <div className="band-title">
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {children}
    </div>
  );
}
