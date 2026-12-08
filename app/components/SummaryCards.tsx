export type StatItem = {
  label: string;
  value: string | number;
  note?: string;
  icon?: React.ReactNode;
};

export default function SummaryCards({ items }: { items: StatItem[] }) {
  return (
    <section className="stat-grid" aria-label="Ringkasan statistik">
      {items.map((item) => (
        <article key={item.label} className="stat-card">
          <div className="stat-top">
            <span>{item.label}</span>
            {item.icon ? <span className="stat-icon">{item.icon}</span> : null}
          </div>
          <p className="stat-value">{item.value}</p>
          {item.note ? <p className="stat-note">{item.note}</p> : null}
        </article>
      ))}
    </section>
  );
}
