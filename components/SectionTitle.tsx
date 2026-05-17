// Section heading with an optional right-aligned meta label.
export function SectionTitle({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {meta ? <span className="section-meta mono">{meta}</span> : null}
    </div>
  );
}
