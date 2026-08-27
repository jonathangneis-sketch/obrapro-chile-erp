"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface CrmLinkItem {
  icon?: React.ReactNode;
  label: string;
  href: string;
}

export interface CrmActionBtn {
  label: string;
  href: string;
}

interface CrmCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  themeColor: "purple" | "orange" | "green";
  links: CrmLinkItem[];
  actions: CrmActionBtn[];
}

const THEMES = {
  purple: {
    bg: "rgba(139, 92, 246, 0.04)",
    iconBg: "rgba(139, 92, 246, 0.15)",
    iconColor: "rgb(139, 92, 246)",
    btnBg: "rgba(139, 92, 246, 0.1)",
    btnHover: "rgba(139, 92, 246, 0.15)",
    btnText: "rgb(124, 58, 237)",
  },
  orange: {
    bg: "rgba(249, 115, 22, 0.04)",
    iconBg: "rgba(249, 115, 22, 0.15)",
    iconColor: "rgb(249, 115, 22)",
    btnBg: "rgba(249, 115, 22, 0.1)",
    btnHover: "rgba(249, 115, 22, 0.15)",
    btnText: "rgb(234, 88, 12)",
  },
  green: {
    bg: "rgba(34, 197, 94, 0.04)",
    iconBg: "rgba(34, 197, 94, 0.15)",
    iconColor: "rgb(34, 197, 94)",
    btnBg: "rgba(34, 197, 94, 0.1)",
    btnHover: "rgba(34, 197, 94, 0.15)",
    btnText: "rgb(22, 163, 74)",
  },
};

export function CrmCard({
  title,
  description,
  icon,
  themeColor,
  links,
  actions,
}: CrmCardProps) {
  const t = THEMES[themeColor];

  return (
    <div
      style={{
        background: t.bg,
        borderRadius: "24px",
        padding: "32px",
        display: "flex",
        flexDirection: "column",
        minHeight: "100%",
        border: "1px solid rgba(0,0,0,0.02)",
      }}
    >
      {/* Icon Area */}
      <div
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "16px",
          background: t.iconBg,
          color: t.iconColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "24px",
        }}
      >
        {icon}
      </div>

      {/* Header */}
      <h2
        style={{
          fontSize: "24px",
          fontWeight: 800,
          color: "var(--text-primary)",
          letterSpacing: "-0.03em",
          margin: "0 0 12px 0",
        }}
      >
        {title}
      </h2>
      <p
        style={{
          fontSize: "14px",
          color: "var(--text-secondary)",
          lineHeight: 1.5,
          margin: "0 0 32px 0",
        }}
      >
        {description}
      </p>

      {/* Links List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px", flexGrow: 1 }}>
        {links.map((link, i) => (
          <Link
            key={i}
            href={link.href}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 20px",
              background: "#ffffff",
              borderRadius: "12px",
              textDecoration: "none",
              color: "var(--text-primary)",
              fontWeight: 700,
              fontSize: "14px",
              boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              transition: "transform 0.2s, box-shadow 0.2s",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
              (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 12px rgba(0,0,0,0.05)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.transform = "none";
              (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 4px rgba(0,0,0,0.02)";
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {link.icon && (
                <span style={{ color: t.iconColor, display: "flex" }}>
                  {link.icon}
                </span>
              )}
              {link.label}
            </div>
            <div
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "8px",
                background: "var(--bg-base)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-muted)",
              }}
            >
              <ChevronRight size={14} strokeWidth={3} />
            </div>
          </Link>
        ))}
      </div>

      {/* Actions */}
      {actions.length > 0 && (
        <div style={{ display: "flex", gap: "12px", marginTop: "32px", flexWrap: "wrap" }}>
          {actions.map((act, i) => (
            <Link
              key={i}
              href={act.href}
              style={{
                padding: "8px 16px",
                background: t.btnBg,
                color: t.btnText,
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                textDecoration: "none",
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = t.btnHover;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = t.btnBg;
              }}
            >
              {act.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
