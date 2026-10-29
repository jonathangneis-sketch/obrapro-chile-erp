// Aplica las ediciones de gas-glp a los 4 archivos existentes, conservando CRLF/LF.
// Idempotente: si una edición ya está aplicada, la omite. Uso (desde la raíz del repo):
//   node aplicar-gas-glp-edits.mjs [--dry]
import { readFileSync, writeFileSync } from "node:fs";

const DRY = process.argv.includes("--dry");

function editar(ruta, ediciones) {
  const crudo = readFileSync(ruta, "utf8");
  const crlf = crudo.includes("\r\n");
  let s = crlf ? crudo.replace(/\r\n/g, "\n") : crudo;
  for (const { id, ya, antes, despues } of ediciones) {
    if (s.includes(ya)) {
      console.log(`  = ${id}: ya aplicada`);
      continue;
    }
    if (ediciones.find((e) => e.id === id)?.noAplicaSiAusente) {
      console.log(`  = ${id}: no aplica; el elemento legacy ya no existe`);
      continue;
    }
    const n = s.split(antes).length - 1;
    if (n !== 1) {
      console.error(`  ! ${id}: ancla encontrada ${n} veces (se esperaba 1) en ${ruta}`);
      process.exitCode = 1;
      return;
    }
    s = s.replace(antes, () => despues);
    console.log(`  + ${id}`);
  }
  if (!DRY) writeFileSync(ruta, crlf ? s.replace(/\n/g, "\r\n") : s);
}

console.log("estadoHerramientaService.ts");
editar("src/lib/services/estadoHerramientaService.ts", [
  {
    id: "HerramientaId glp-dimensionamiento",
    ya: '"glp-dimensionamiento"',
    antes: '  | "gas-proyecto"\n',
    despues: '  | "gas-proyecto"\n  | "glp-dimensionamiento"\n',
  },
]);

console.log("ds66/index.ts");
editar("src/lib/gas/ds66/index.ts", [
  {
    id: "exports GLP",
    ya: "glpDimensionamiento",
    antes: 'export * from "./glp";\n',
    despues:
      'export * from "./glp";\nexport * from "./glpTablasTranscritas";\nexport * from "./glpDimensionamiento";\n',
  },
]);

console.log("MemoriaGas.tsx");
editar("src/components/engineering/gas/MemoriaGas.tsx", [
  {
    id: "import panel",
    ya: 'import DimensionamientoGLP from "./DimensionamientoGLP";',
    antes: 'import VerificacionDS66 from "./VerificacionDS66";',
    despues:
      'import VerificacionDS66 from "./VerificacionDS66";\nimport DimensionamientoGLP from "./DimensionamientoGLP";\nimport type { ResumenEquipoGLP } from "@/lib/gas/ds66";',
  },
  {
    id: "estado resumenGLP",
    ya: "const [resumenGLP, setResumenGLP]",
    antes: '  const [isoUri, setIsoUri] = useState("");',
    despues:
      '  const [isoUri, setIsoUri] = useState("");\n  const [resumenGLP, setResumenGLP] = useState<ResumenEquipoGLP | null>(null);',
  },
  {
    id: "payload PDF equipoGLP",
    ya: "equipoGLP:",
    antes: "          networkResult: resultado,\n          auditResult: null,\n        });",
    despues:
      '          networkResult: resultado,\n          auditResult: null,\n          equipoGLP:\n            gasType === "GLP" && tipoInstalacionGLP === "CILINDROS_45KG"\n              ? resumenGLP\n              : null,\n        });',
  },
  {
    id: "deps generatePDF",
    ya: "      resumenGLP,\n      gasType,\n      tipoInstalacionGLP,\n    ],",
    antes: "      bomMaterials,\n      isoUri,\n    ],\n  );\n\n  // ── DOCX",
    despues:
      "      bomMaterials,\n      isoUri,\n      resumenGLP,\n      gasType,\n      tipoInstalacionGLP,\n    ],\n  );\n\n  // ── DOCX",
  },
  {
    id: "rótulo tarjeta antigua",
    ya: "Estimación — no normativa",
    antes: "                    DS N°66 Anexo B\n                  </span>",
    despues: "                    Estimación — no normativa\n                  </span>",
    noAplicaSiAusente: true,
  },
  {
    id: "montaje panel GLP",
    ya: "<DimensionamientoGLP",
    antes: "        {/* ── VERIFICACIÓN DS 66 ─────────────────────────────────────────── */}\n",
    despues:
      '        {/* ── EQUIPO DE CILINDROS GLP (DS 66 arts. 62–66) ────────────────── */}\n        {gasType === "GLP" && tipoInstalacionGLP === "CILINDROS_45KG" && (\n          <DimensionamientoGLP\n            projectId={projectId ?? null}\n            comunaProyecto={comuna}\n            onResumen={setResumenGLP}\n          />\n        )}\n\n        {/* ── VERIFICACIÓN DS 66 ─────────────────────────────────────────── */}\n',
  },
]);

console.log("GasMemoGenerator.ts");
editar("src/lib/services/pdf/generators/GasMemoGenerator.ts", [
  {
    id: "import ResumenEquipoGLP",
    ya: 'import type { ResumenEquipoGLP }',
    antes: 'import type { GasNetworkResult } from "@/lib/domain/gas/types";',
    despues:
      'import type { GasNetworkResult } from "@/lib/domain/gas/types";\nimport type { ResumenEquipoGLP } from "@/lib/gas/ds66";',
  },
  {
    id: "payload equipoGLP",
    ya: "equipoGLP?: ResumenEquipoGLP",
    antes: "  networkResult?: GasNetworkResult | null;\n}",
    despues:
      "  networkResult?: GasNetworkResult | null;\n  /** Equipo de cilindros GLP dimensionado según DS 66 arts. 62–66 (método normativo). */\n  equipoGLP?: ResumenEquipoGLP | null;\n}",
  },
  {
    id: "llamada renderEquipoGLP",
    ya: "this.renderEquipoGLP(data.equipoGLP)",
    antes: "      this.renderBateria(data.networkResult);\n",
    despues:
      "      this.renderBateria(data.networkResult);\n      if (data.equipoGLP) this.renderEquipoGLP(data.equipoGLP);\n",
  },
  {
    id: "índice 6B",
    ya: '["6", "Equipo de cilindros GLP (DS N°66 arts. 62–66)"',
    antes: '      ["6", "Dimensionamiento batería/estanque GLP", "7"],',
    despues:
      '      ["6", "Dimensionamiento batería/estanque GLP", "7"],\n      ...(data.equipoGLP ? [["6B", "Equipo de cilindros GLP (DS N°66 arts. 62–66)", "8"]] : []),',
  },
  {
    id: "método renderEquipoGLP",
    ya: "private renderEquipoGLP",
    antes: "    if (b.warnings.length) this.renderWarnings(b.warnings);\n  }\n",
    despues: `    this.renderWarnings([
      "Las tasas de vaporización en kg/h de esta sección son una estimación de referencia sin fuente normativa. El método del DS N°66 (63.3) se presenta en la sección «Equipo de cilindros GLP».",
      ...b.warnings,
    ]);
  }

  // ── Equipo de cilindros GLP (DS 66 arts. 62–66) ───────────────────────────────

  private renderEquipoGLP(r: ResumenEquipoGLP) {
    this.doc.addPage();
    this.header("6B. EQUIPO DE CILINDROS GLP — DS N°66 ARTS. 62 A 66");
    autoTable(this.doc, {
      startY: 40,
      head: [["Parámetro", "Valor", "Referencia"]],
      body: r.filas,
      theme: "grid",
      headStyles: { font: "courier", fillColor: [0, 0, 0], textColor: 255, fontStyle: "bold", fontSize: 9 },
      styles: { font: "courier", fontSize: 9, cellPadding: 3, lineWidth: 1, lineColor: [0, 0, 0], textColor: [0, 0, 0] },
      margin: { left: 20, right: 20 },
    });
    const notas = [...r.observaciones];
    if (!r.contrastado) {
      notas.unshift(
        "RESULTADO ESTIMATIVO: las Tablas XVI a XIX, las temperaturas por comuna y la fórmula f.7 no han sido contrastadas con el Diario Oficial (19-07-2007, pp. 37–38). Verificar antes de presentar a la SEC.",
      );
    }
    if (notas.length) this.renderWarnings(notas);
  }
`,
  },
]);
