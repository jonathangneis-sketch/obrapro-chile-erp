"use client";

import React from "react";

export function ProfileSectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "16px",
        padding: "24px 32px",
        border: "1px solid rgba(0,0,0,0.05)",
        boxShadow: "0 4px 12px rgba(0,0,0,0.02)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#2563eb", margin: "0 0 24px 0" }}>
        {title}
      </h3>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
        {children}
      </div>
    </div>
  );
}
