const fs = require('fs');
let content = fs.readFileSync('src/components/engineering/electrico/CuadroCargasSEC.tsx', 'utf8');

const oldStr = `  const calculatedCircuits = useMemo<CircuitCalculated[]>(
    () => rows.map(computeCircuitRow),
    [rows]
  );

  const summary = useMemo<ProjectSummary>(
    () => computeProjectSummary(calculatedCircuits),
    [calculatedCircuits]
  );`;

const newStr = `  const { calculatedCircuits, summary, rawAudit } = useMemo(() => {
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

content = content.replace(oldStr, newStr);
fs.writeFileSync('src/components/engineering/electrico/CuadroCargasSEC.tsx', content);
