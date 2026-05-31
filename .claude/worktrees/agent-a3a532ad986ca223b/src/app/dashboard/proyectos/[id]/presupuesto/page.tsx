"use client";

import React from "react";
import { useParams } from "next/navigation";
import PresupuestoMaestro from "@/components/financial/PresupuestoMaestro";

export default function PresupuestoMaestroProjectWrapper() {
  const params = useParams();
  const projectId = params?.id as string;

  if (!projectId) return null;

  return <PresupuestoMaestro projectId={projectId} />;
}
