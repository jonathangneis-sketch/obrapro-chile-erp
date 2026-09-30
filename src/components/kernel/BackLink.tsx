"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackLink({
  href,
  label = "Volver",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link 
      href={href}
      className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--text-primary)] hover:opacity-70 transition-opacity font-mono py-2"
    >
      <ArrowLeft size={16} />
      {label}
    </Link>
  );
}
