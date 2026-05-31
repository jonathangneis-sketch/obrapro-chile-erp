"use client";

import React from "react";
import { useParams } from "next/navigation";
import MemoriaTermica from "@/components/engineering/termico/MemoriaTermica";

export default function ModuloTermicoV3Page() {
  const params = useParams();
  const projectId = params?.id as string;

  return <MemoriaTermica projectId={projectId} />;
}
