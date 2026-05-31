const fs = require('fs');

let content = fs.readFileSync('src/components/engineering/electrico/CuadroCargasSEC.tsx', 'utf8');

// 1. Add Lock, Eye icons to imports
content = content.replace(
  'import { \n  Zap,',
  'import { \n  Zap, \n  Lock, \n  Eye,'
);
// In case the file has \r\n
content = content.replace(
  'import { \r\n  Zap,',
  'import { \r\n  Zap, \r\n  Lock, \r\n  Eye,'
);

// 2. Import ElectricalEngine
content = content.replace(
  'import { cn } from "@/lib/utils";',
  'import { cn } from "@/lib/utils";\nimport { ElectricalEngine } from "@/lib/engines/electric";\nimport { ElectricalMemoGenerator, ElectricalMemoPayload } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";'
);

// 3. Replace useMemos with Engine integration
const useMemoRegex = /const calculatedCircuits = useMemo<CircuitCalculated\[\]>\([\s\S]*?\[calculatedCircuits\]\r?\n\s*\);/m;

const newMemos = `const { calculatedCircuits, summary, rawAudit } = useMemo(() => {
    // 1. Prepare engine input
    const engineInput = {
      id: "main-tablero",
      type: "DISTRIBUCION" as const,
      phases: 1 as const,
      circuits: rows.map(r => ({
        id: r.id,
        type: r.type === "Iluminación" ? "ALUMBRADO" : "ENCHUFES",
        powerWatts: parseInputSafe(r.powerW) * parseInputSafe(r.quantity),
        lengthMeters: parseInputSafe(r.lengthCm) / 100,
        location: "INTERIOR" as const,
        phases: 1 as const
      }))
    };

    // 2. Run Autonomous Engine
    const audit = ElectricalEngine.auditTablero(engineInput as any);

    // 3. Map back to UI format
    const calcCircs = rows.map(r => {
      const q = parseInputSafe(r.quantity);
      const p = parseInputSafe(r.powerW);
      const l = parseInputSafe(r.lengthCm);
      const invalid = q < 1 || p <= 0 || l < 0;

      const comp = audit.computedTablero.circuits.find(c => c.id === r.id);
      const res = audit.circuitResults.find(c => c.circuitId === r.id);

      if (invalid || !comp || !res) {
        return {
          id: r.id, type: r.type, quantity: Math.max(0, q), powerW: Math.max(0, p), lengthCm: Math.max(0, l),
          totalPowerW: 0, currentA: 0,
          spec: CONDUCTOR_SPECS[r.type],
          voltageDrop: null,
          validation: { status: ComplianceStatus.INCOMPLETE, alerts: ["Datos incompletos"] }
        };
      }

      return {
        id: r.id, type: r.type, quantity: q, powerW: p, lengthCm: l,
        totalPowerW: comp.powerWatts,
        currentA: res.currentIn,
        spec: { sectionMm2: comp.sectionMm2, breakerLabel: comp.disyuntorAmp + "A", breakerAmperes: comp.disyuntorAmp },
        voltageDrop: {
          deltaV: 0, dropPct: res.voltageDropPercent, maxAllowedPct: 3, exceeds: res.voltageDropPercent > 3
        },
        validation: {
          status: res.voltageDropPercent > 3 ? ComplianceStatus.CRITICAL : ComplianceStatus.OK,
          alerts: res.voltageDropPercent > 3 ? ["Caída de tensión > 3%"] : []
        }
      };
    });

    const summ = {
      totalInstalledW: audit.potenciaTotalWatts,
      maxDemandW: audit.potenciaDemandadaWatts,
      totalCurrentA: audit.corrienteTotalAmp,
      activeAlerts: audit.warnings.length,
      criticalAlerts: audit.warnings.length,
      overallStatus: audit.isValid ? ComplianceStatus.OK : ComplianceStatus.CRITICAL
    };

    return { calculatedCircuits: calcCircs, summary: summ, rawAudit: audit };
  }, [rows]);`;

content = content.replace(useMemoRegex, newMemos);

// 4. Update the table columns to show the Lock icon
const sectionRegex = /\{spec.sectionMm2\} mm²/;
const newSection = `<Lock size={10} className="inline mr-1 text-amber-600/50" /> {spec.sectionMm2} mm²`;
content = content.replace(sectionRegex, newSection);

const breakerRegex = /\{spec.breakerLabel\}/;
const newBreaker = `<Lock size={10} className="inline mr-1 text-slate-400" /> {spec.breakerLabel}`;
content = content.replace(breakerRegex, newBreaker);

// 5. Update Export Memo logic to use Generator and add Preview button
const newExportMemo = `
  const getMemoPayload = (): ElectricalMemoPayload => ({
    projectName: projectInfo.nombre,
    clientName: projectInfo.propietario,
    location: { lat: "-33.45", lng: "-70.66", address: projectInfo.ubicacion },
    auditResult: rawAudit,
    bomData: [],
    date: new Date().toLocaleDateString()
  });

  const handlePreviewPDF = () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(getMemoPayload());
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportMemoriaPDF = async () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(getMemoPayload());
      doc.save(\`Memoria_Explicativa_SEC_\${projectInfo.nombre.replace(/\\s+/g, "_") || "PROY"}.pdf\`);
      return;
    } catch (err) { console.error(err); }
  };
`;

const exportMemoStart = content.indexOf('const handleExportMemoriaPDF = async () => {');
const returnStart = content.indexOf('  return (', exportMemoStart);

if (exportMemoStart !== -1 && returnStart !== -1) {
  content = content.slice(0, exportMemoStart) + newExportMemo + "\n" + content.slice(returnStart);
}

// 6. Add Eye button
const oldButtons = `<FileDown size={14} />
                      Exportar Memoria
                    </button>`;
const newButtons = `<FileDown size={14} />
                      Exportar Memoria
                    </button>
                    <button
                      onClick={handlePreviewPDF}
                      className="
                        flex items-center gap-2.5 px-5 py-3.5 rounded-xl border
                        border-engineering-navy bg-engineering-navy text-white
                        hover:bg-engineering-navy/90
                        text-[10px] font-sec-mono font-black tracking-widest uppercase transition-all duration-200
                        focus:outline-none cursor-pointer hover:scale-105 active:scale-95
                      "
                    >
                      <Eye size={14} />
                      Previsualizar
                    </button>`;
content = content.replace(oldButtons, newButtons);
content = content.replace(oldButtons.replace(/\n/g, '\r\n'), newButtons.replace(/\n/g, '\r\n'));

fs.writeFileSync('src/components/engineering/electrico/CuadroCargasSEC.tsx', content);
console.log("Patch applied successfully.");
