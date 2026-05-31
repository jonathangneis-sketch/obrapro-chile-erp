"use client";

import React from "react";
import { useParams } from "next/navigation";
import CuadroCargasSEC from "@/components/engineering/electrico/CuadroCargasSEC";

export default function CuadroCargasProjectWrapper() {
  const params = useParams();
  const projectId = params?.id as string;

  if (!projectId) return null;

  return <CuadroCargasSEC projectId={projectId} />;
}
