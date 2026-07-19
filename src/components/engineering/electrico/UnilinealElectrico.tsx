"use client";

import React, { useEffect, useRef, useState } from "react";
import type {
  TableroAuditResult,
  RICCircuitComputed,
} from "@/lib/engines/electric";
import { Download, RefreshCw } from "lucide-react";

interface UnilinealElectricoProps {
  rawAudit: TableroAuditResult;
  onImageGenerated?: (uri: string) => void;
}

export const UnilinealElectrico: React.FC<UnilinealElectricoProps> = ({
  rawAudit,
  onImageGenerated,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!canvasRef.current || !rawAudit || !rawAudit.computedTablero) return;

    setIsGenerating(true);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Configuración del canvas para alta resolución
    const dpi = window.devicePixelRatio || 2;
    const width = 1200;

    // Altura dinámica: Depende de la cantidad de circuitos
    const circuits = rawAudit.computedTablero.circuits;
    const height = Math.max(600, 300 + circuits.length * 60);

    canvas.width = width * dpi;
    canvas.height = height * dpi;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Leer variables CSS del tema
    const styles = window.getComputedStyle(document.documentElement);
    const colorBg =
      styles.getPropertyValue("--color-hud-bg").trim() || "#0F172A";
    const colorGrid =
      styles.getPropertyValue("--color-hud-grid").trim() || "#1E293B";
    const colorPrimary =
      styles.getPropertyValue("--color-hud-primary").trim() || "#38BDF8";
    const colorText =
      styles.getPropertyValue("--color-hud-text").trim() || "#e2e8f0";
    const colorTextMuted =
      styles.getPropertyValue("--color-hud-text-muted").trim() || "#64748B";
    const colorWarning =
      styles.getPropertyValue("--color-hud-warning").trim() || "#fcd34d";
    const colorDanger =
      styles.getPropertyValue("--color-hud-danger").trim() || "#ef4444";
    const colorAccent =
      styles.getPropertyValue("--color-hud-accent").trim() || "#a78bfa";

    ctx.scale(dpi, dpi);
    ctx.clearRect(0, 0, width, height);

    // Fondo técnico CAD suave
    ctx.fillStyle = colorBg;
    ctx.fillRect(0, 0, width, height);

    // Grid de fondo
    ctx.strokeStyle = colorGrid;
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Estilos principales
    ctx.strokeStyle = colorPrimary; // Linea principal celeste técnico
    ctx.lineWidth = 3;
    ctx.fillStyle = colorText; // Texto principal

    // Helper de texto
    const drawText = (
      text: string,
      x: number,
      y: number,
      size = 12,
      bold = false,
      color = colorText,
      align: CanvasTextAlign = "left",
    ) => {
      ctx.font = `${bold ? "bold " : ""}${size}px 'Share Tech Mono', monospace`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
    };

    const drawLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      color = colorPrimary,
      width = 2,
    ) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    // Dibujo del Medidor y Empalme
    const startX = 100;
    const startY = 100;

    // Red exterior
    drawLine(startX, 40, startX, startY);
    drawText("RED EXTERIOR", startX, 30, 14, true, colorTextMuted, "center");

    // Medidor (Círculo con M)
    ctx.beginPath();
    ctx.arc(startX, startY + 20, 20, 0, 2 * Math.PI);
    ctx.strokeStyle = colorWarning;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawText("M", startX, startY + 25, 18, true, colorWarning, "center");
    drawText(
      `Empalme ${rawAudit.computedTablero.tipoEmpalme}`,
      startX + 30,
      startY + 15,
      12,
      false,
      colorTextMuted,
      "left",
    );
    drawText(
      `${rawAudit.potenciaDemandadaWatts.toFixed(0)} W`,
      startX + 30,
      startY + 30,
      12,
      true,
      colorWarning,
      "left",
    );

    // Linea hacia el Disyuntor General
    drawLine(startX, startY + 40, startX, startY + 100);

    // Disyuntor General (Rectángulo + X)
    ctx.strokeStyle = colorPrimary;
    ctx.strokeRect(startX - 15, startY + 100, 30, 40);
    drawLine(
      startX - 15,
      startY + 100,
      startX + 15,
      startY + 140,
      colorPrimary,
      1,
    );
    drawLine(
      startX + 15,
      startY + 100,
      startX - 15,
      startY + 140,
      colorPrimary,
      1,
    );

    drawText(
      "DISYUNTOR GENERAL",
      startX + 40,
      startY + 115,
      12,
      true,
      colorText,
      "left",
    );
    drawText(
      `Termomagnético Curva C - ${rawAudit.computedTablero.phases}x${rawAudit.computedTablero.disyuntorGeneralAmp}A`,
      startX + 40,
      startY + 130,
      12,
      false,
      colorPrimary,
      "left",
    );

    // Linea hacia la barra principal
    drawLine(startX, startY + 140, startX, startY + 200);

    // Barra principal horizontal
    const barraXEnd = width - 100;
    drawLine(startX, startY + 200, barraXEnd, startY + 200, colorDanger, 4);

    drawText(
      "BARRAS DE DISTRIBUCIÓN TABLERO GENERAL",
      startX + 10,
      startY + 190,
      14,
      true,
      colorDanger,
      "left",
    );

    // Agrupación por Diferenciales
    const diferenciales = rawAudit.computedTablero.diferenciales || [];
    let currentX = startX + 50;

    diferenciales.forEach((dif, difIndex) => {
      // Línea de bajada hacia el diferencial
      drawLine(currentX, startY + 200, currentX, startY + 250);

      // Dibujar Diferencial (Rectángulo con óvalo o 'RCD')
      ctx.strokeRect(currentX - 20, startY + 250, 40, 30);
      drawText("RCD", currentX, startY + 270, 12, true, colorAccent, "center");

      drawText(
        `Diferencial ${dif.id}`,
        currentX + 30,
        startY + 260,
        12,
        true,
        colorAccent,
        "left",
      );
      drawText(
        `${dif.capacidadAmp}A / ${dif.sensibilidadMa}mA`,
        currentX + 30,
        startY + 275,
        12,
        false,
        colorText,
        "left",
      );

      // Barra secundaria del diferencial
      const circsInDif = circuits.filter(
        (c) => c.idDiferencialAsociado === dif.id,
      );
      const difBarraW = Math.max(100, circsInDif.length * 80);

      drawLine(currentX, startY + 280, currentX, startY + 310);
      drawLine(
        currentX,
        startY + 310,
        currentX + difBarraW,
        startY + 310,
        colorAccent,
        3,
      );

      let cX = currentX + 20;

      circsInDif.forEach((circ) => {
        // Bajar desde la barra del dif
        drawLine(cX, startY + 310, cX, startY + 350);

        // Disyuntor Circuito
        ctx.strokeRect(cX - 15, startY + 350, 30, 40);
        drawLine(cX - 15, startY + 350, cX + 15, startY + 390, colorPrimary, 1);

        drawText(
          `Circuito ${circ.id}`,
          cX,
          startY + 410,
          10,
          true,
          colorText,
          "center",
        );
        drawText(
          `${circ.phases}x${circ.disyuntorAmp}A`,
          cX,
          startY + 425,
          12,
          true,
          colorPrimary,
          "center",
        );
        drawText(
          circ.name.slice(0, 15),
          cX,
          startY + 440,
          10,
          false,
          colorTextMuted,
          "center",
        );

        // Datos del conductor
        drawText(
          `${circ.sectionMm2}mm²`,
          cX,
          startY + 460,
          10,
          false,
          colorWarning,
          "center",
        );
        drawText(
          `${circ.canalizacionId.replace("_", " ")}`,
          cX,
          startY + 475,
          10,
          false,
          colorTextMuted,
          "center",
        );
        drawText(
          `${circ.powerWatts}W`,
          cX,
          startY + 490,
          10,
          true,
          colorDanger,
          "center",
        );

        cX += 80;
      });

      currentX += difBarraW + 60;
    });

    // Circuitos sin diferencial (ej. si hubo error o por config específica)
    const circsSinDif = circuits.filter((c) => !c.idDiferencialAsociado);
    if (circsSinDif.length > 0) {
      let cX = currentX;
      circsSinDif.forEach((circ) => {
        drawLine(cX, startY + 200, cX, startY + 350);

        // Disyuntor Circuito
        ctx.strokeRect(cX - 15, startY + 350, 30, 40);
        drawLine(cX - 15, startY + 350, cX + 15, startY + 390, colorPrimary, 1);

        drawText(
          `Circuito ${circ.id}`,
          cX,
          startY + 410,
          10,
          true,
          colorText,
          "center",
        );
        drawText(
          `${circ.phases}x${circ.disyuntorAmp}A`,
          cX,
          startY + 425,
          12,
          true,
          colorPrimary,
          "center",
        );
        drawText(
          circ.name.slice(0, 15),
          cX,
          startY + 440,
          10,
          false,
          colorTextMuted,
          "center",
        );

        // Datos del conductor
        drawText(
          `${circ.sectionMm2}mm²`,
          cX,
          startY + 460,
          10,
          false,
          colorWarning,
          "center",
        );
        drawText(
          `${circ.powerWatts}W`,
          cX,
          startY + 490,
          10,
          true,
          colorDanger,
          "center",
        );

        cX += 80;
      });
    }

    // Membrete / Cuadro Título Abajo Derecha
    ctx.strokeStyle = colorPrimary;
    ctx.lineWidth = 2;
    ctx.strokeRect(width - 320, height - 120, 300, 100);
    drawText(
      "DIAGRAMA UNILINEAL TABLERO GENERAL",
      width - 310,
      height - 95,
      14,
      true,
      colorText,
      "left",
    );
    drawText(
      `Proyecto: Instalación Eléctrica SEC`,
      width - 310,
      height - 75,
      12,
      false,
      colorTextMuted,
      "left",
    );
    drawText(
      `P_Instalada: ${rawAudit.potenciaTotalWatts} W`,
      width - 310,
      height - 55,
      12,
      false,
      colorTextMuted,
      "left",
    );
    drawText(
      `Generado Automáticamente por ObraPro`,
      width - 310,
      height - 35,
      10,
      false,
      colorPrimary,
      "left",
    );

    // Exportar Data URI
    setTimeout(() => {
      const dataUri = canvas.toDataURL("image/jpeg", 0.9);
      if (onImageGenerated) onImageGenerated(dataUri);
      setIsGenerating(false);
    }, 100);
  }, [rawAudit, onImageGenerated]);

  const handleDownload = () => {
    if (canvasRef.current) {
      const link = document.createElement("a");
      link.download = "Diagrama_Unilineal_ObraPro.jpg";
      link.href = canvasRef.current.toDataURL("image/jpeg", 1.0);
      link.click();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-2">
        <h3 className="text-xs font-black text-[var(--text-primary)] uppercase tracking-wide flex items-center gap-2">
          <RefreshCw
            size={14}
            className={
              isGenerating ? "animate-spin text-blue-500" : "text-[var(--text-muted)]"
            }
          />
          Diagrama Unilineal (Vista Previa SEC)
        </h3>
        <button
          onClick={handleDownload}
          className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] rounded-lg text-[10px] font-bold uppercase transition-all"
        >
          <Download size={12} /> Descargar HD
        </button>
      </div>

      <div className="w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] shadow-inner p-4">
        <canvas
          ref={canvasRef}
          className="max-w-none rounded-lg shadow-sm border"
          style={{
            backgroundColor: "var(--color-hud-bg)",
            borderColor: "var(--color-hud-grid)",
          }}
        />
      </div>
    </div>
  );
};
