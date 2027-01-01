import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav className="flex items-center text-caption font-mono tracking-widest uppercase mb-4 whitespace-nowrap overflow-x-auto pb-1">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <div key={index} className="flex items-center">
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="inline-flex min-h-6 items-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={
                  isLast
                    ? "text-[var(--primary)] font-bold"
                    : "text-[var(--text-muted)]"
                }
              >
                {item.label}
              </span>
            )}

            {!isLast && (
              <span className="mx-2 text-[var(--border-strong)] font-bold">
                /
              </span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
