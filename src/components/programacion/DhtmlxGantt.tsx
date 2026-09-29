"use client";

import React, { useEffect, useRef } from "react";
import "dhtmlx-gantt/codebase/dhtmlxgantt.css";
// import gantt directly, but it needs to be client-side only. We will use require in useEffect to avoid SSR issues.

interface GanttProps {
  tasks: {
    data: any[];
    links: any[];
  };
  onDataUpdated?: (action: string, entityType: string, id: string, item: any) => void;
}

export default function DhtmlxGantt({ tasks, onDataUpdated }: GanttProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ganttRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && containerRef.current && !ganttRef.current) {
      // Dynamic import to prevent SSR issues
      const { gantt } = require("dhtmlx-gantt");
      
      // Configuration
      gantt.config.date_format = "%Y-%m-%d";
      gantt.config.drag_links = true;
      gantt.config.drag_progress = true;
      gantt.config.work_time = true; // Skip weekends
      gantt.config.skip_off_time = true;
      
      // Basic columns
      gantt.config.columns = [
        { name: "text", label: "Partida", tree: true, width: '*' },
        { name: "start_date", label: "Inicio", align: "center", width: 80 },
        { name: "duration", label: "Días", align: "center", width: 60 },
        { name: "add", label: "", width: 44 }
      ];

      gantt.init(containerRef.current);
      gantt.parse(tasks);
      
      ganttRef.current = gantt;

      // Data Processor for Bidirectional sync
      const dp = gantt.createDataProcessor({
        task: {
          create: (data: any) => onDataUpdated?.("create", "task", data.id, data),
          update: (data: any, id: string) => onDataUpdated?.("update", "task", id, data),
          delete: (id: string) => onDataUpdated?.("delete", "task", id, null)
        },
        link: {
          create: (data: any) => onDataUpdated?.("create", "link", data.id, data),
          update: (data: any, id: string) => onDataUpdated?.("update", "link", id, data),
          delete: (id: string) => onDataUpdated?.("delete", "link", id, null)
        }
      });

      return () => {
        if (dp) dp.destructor();
        gantt.clearAll();
        ganttRef.current = null;
      };
    }
  }, []);

  // Update tasks when props change
  useEffect(() => {
    if (ganttRef.current) {
      ganttRef.current.clearAll();
      ganttRef.current.parse(tasks);
      ganttRef.current.render();
    }
  }, [tasks]);

  return (
    <div className="w-full h-full relative" style={{ minHeight: "500px" }}>
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}
