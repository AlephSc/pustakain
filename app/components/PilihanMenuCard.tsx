import Link from "next/link";
import { ArrowRight } from "lucide-react";

export type MenuCardItem = {
  href: string;
  title: string;
  description: string;
  actionLabel: string;
  icon: React.ReactNode;
};

export default function PilihanMenuCard({ items }: { items: MenuCardItem[] }) {
  return (
    <section className="menu-grid" aria-label="Pemilihan menu">
      {items.map((item) => (
        <Link key={item.href} href={item.href} className="menu-card">
          <div>
            <div className="menu-card-head">
              <div>
                <h3>{item.title}</h3>
              </div>
              <span className="menu-card-icon" aria-hidden="true">
                {item.icon}
              </span>
            </div>
            <p>{item.description}</p>
          </div>
          <div className="menu-card-foot">
            <span>{item.actionLabel}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </div>
        </Link>
      ))}
    </section>
  );
}
