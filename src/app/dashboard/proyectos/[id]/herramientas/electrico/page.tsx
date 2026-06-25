"use client";

import React from "react";
import CuadroCargasSEC from "@/components/engineering/electrico/CuadroCargasSEC";

export default function ElectricoToolSandbox() {
  // Thin shell para la herramienta independiente (sandbox)
  // Reemplaza los ~1500 líneas del megacomponente anterior.
  return <CuadroCargasSEC isSandbox={true} projectId="sandbox" />;
}
