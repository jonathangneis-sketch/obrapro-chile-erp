import React from "react";
import { ProjectGuard } from "@/components/kernel/ProjectGuard";

export default function EspecialidadesLayout({ children }: { children: React.ReactNode }) {
  return <ProjectGuard>{children}</ProjectGuard>;
}
