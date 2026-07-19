import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav className="flex items-center text-sm text-[var(--text-secondary)] mb-6 whitespace-nowrap overflow-x-auto pb-1">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <div key={index} className="flex items-center">
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="hover:text-[var(--text-primary)] dark:text-zinc-300 transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={
                  isLast
                    ? "text-[var(--text-primary)] dark:text-zinc-100 font-medium"
                    : "text-[var(--text-secondary)]"
                }
              >
                {item.label}
              </span>
            )}

            {!isLast && (
              <ChevronRight className="w-4 h-4 mx-2 text-[var(--text-primary)] flex-shrink-0" />
            )}
          </div>
        );
      })}
    </nav>
  );
}
