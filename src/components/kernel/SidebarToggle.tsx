"use client";

import React, { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

export default function SidebarToggle() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    // Al cargar, revisar si el usuario lo tenia colapsado antes
    const saved = localStorage.getItem("obrapro_sidebar_collapsed");
    if (saved === "true") {
      setIsCollapsed(true);
      document.body.classList.add("sidebar-collapsed");
    }
  }, []);

  const toggleSidebar = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    if (newState) {
      document.body.classList.add("sidebar-collapsed");
    } else {
      document.body.classList.remove("sidebar-collapsed");
    }
    localStorage.setItem("obrapro_sidebar_collapsed", String(newState));
  };

  return (
    <button
      onClick={toggleSidebar}
      className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
      aria-label="Alternar menú lateral"
      title={isCollapsed ? "Expandir menú" : "Colapsar menú"}
    >
      {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
    </button>
  );
}
