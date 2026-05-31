"use client";

import React from "react";
import { useParams } from "next/navigation";
import MemoriaSanitaria from "@/components/engineering/sanitario/MemoriaSanitaria";

export default function MemoriaSanitariaProjectWrapper() {
  const params = useParams();
  const projectId = params?.id as string;

  if (!projectId) return null;

  return <MemoriaSanitaria projectId={projectId} />;
}
