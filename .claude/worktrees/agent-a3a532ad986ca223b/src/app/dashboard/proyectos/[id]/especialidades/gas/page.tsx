"use client";

import React from "react";
import { useParams } from "next/navigation";
import MemoriaGas from "@/components/engineering/gas/MemoriaGas";

export default function MemoriaGasProjectWrapper() {
  const params = useParams();
  const projectId = params?.id as string;

  if (!projectId) return null;

  return <MemoriaGas projectId={projectId} />;
}
