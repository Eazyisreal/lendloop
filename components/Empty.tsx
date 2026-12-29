type Props = { title: string; children: React.ReactNode };

/** Says what belongs here and how to start. */
export function Empty({ title, children }: Props) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
