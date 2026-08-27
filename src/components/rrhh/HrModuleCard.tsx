"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface HrLinkItem {
  icon?: React.ReactNode;
  label: string;
  href?: string;
  badge?: string;
  onClick?: () => void;
}

interface HrModuleCardProps {
  title: string;
  icon?: React.ReactNode;
  themeColor: "blue" | "green" | "orange" | "gray" | "red";
  links: HrLinkItem[];
}

const THEMES = {
  blue: {
    headerBg: "#5472d3", // Nice corporate blue
    bodyBg: "rgba(84, 114, 211, 0.04)",
    iconColor: "#5472d3",
    iconBg: "rgba(84, 114, 211, 0.15)",
  },
  green: {
    headerBg: "#48bb78",
    bodyBg: "rgba(72, 187, 120, 0.04)",
    iconColor: "#48bb78",
    iconBg: "rgba(72, 187, 120, 0.15)",
  },
  orange: {
    headerBg: "#ed8936",
    bodyBg: "rgba(237, 137, 54, 0.04)",
    iconColor: "#ed8936",
    iconBg: "rgba(237, 137, 54, 0.15)",
  },
  gray: {
    headerBg: "#718096",
    bodyBg: "rgba(113, 128, 150, 0.04)",
    iconColor: "#718096",
    iconBg: "rgba(113, 128, 150, 0.15)",
  },
  red: {
    headerBg: "#ef4444",
    bodyBg: "rgba(239, 68, 68, 0.04)",
    iconColor: "#ef4444",
    iconBg: "rgba(239, 68, 68, 0.15)",
  },
};

export function HrModuleCard({ title, icon, themeColor, links }: HrModuleCardProps) {
  const t = THEMES[themeColor];

  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "16px",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        border: "1px solid rgba(0,0,0,0.05)",
        boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
      }}
    >
      {/* Header Fuerte */}
      <div
        style={{
          background: t.headerBg,
          padding: "16px 20px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          color: "#ffffff",
        }}
      >
        {icon && (
          <div style={{ background: "rgba(255,255,255,0.2)", padding: "6px", borderRadius: "8px" }}>
            {icon}
          </div>
        )}
        <h2 style={{ fontSize: "18px", fontWeight: 700, margin: 0, letterSpacing: "-0.01em" }}>
          {title}
        </h2>
      </div>

      {/* Cuerpo / Enlaces */}
      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "8px", background: t.bodyBg, flexGrow: 1 }}>
        {links.map((link, i) => {
          const commonProps = {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 16px",
              background: "#ffffff",
              borderRadius: "8px",
              textDecoration: "none",
              color: "var(--text-primary)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.02)",
              transition: "transform 0.2s",
              cursor: "pointer",
            },
            onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
              (e.currentTarget as HTMLElement).style.transform = "translateX(4px)";
            },
            onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
              (e.currentTarget as HTMLElement).style.transform = "none";
            },
            onClick: link.onClick,
          };
          
          const InnerContent = (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {link.icon && (
                  <span style={{ color: t.iconColor, display: "flex", background: t.iconBg, padding: "6px", borderRadius: "6px" }}>
                    {link.icon}
                  </span>
                )}
                <span style={{ fontSize: "14px", fontWeight: 600 }}>{link.label}</span>
              </div>
  
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {link.badge && (
                  <span
                    style={{
                      background: t.headerBg,
                      color: "white",
                      padding: "4px 8px",
                      borderRadius: "4px",
                      fontSize: "11px",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {link.badge}
                  </span>
                )}
                <ChevronRight size={14} style={{ color: "var(--text-muted)" }} strokeWidth={3} />
              </div>
            </>
          );

          if (link.href && !link.onClick) {
            return (
              <Link key={i} href={link.href} {...commonProps}>
                {InnerContent}
              </Link>
            );
          }

          return (
            <div key={i} {...commonProps}>
              {InnerContent}
            </div>
          );
        })}
      </div>
    </div>
  );
}
