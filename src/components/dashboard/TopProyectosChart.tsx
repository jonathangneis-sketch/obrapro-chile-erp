"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface Proyecto {
  id: string;
  nombre: string;
  presupuesto: number;
  avance: number;
}

interface TopProyectosChartProps {
  proyectos: Proyecto[];
}

export function TopProyectosChart({ proyectos }: TopProyectosChartProps) {
  const data = proyectos.map((p) => ({
    nombre: p.nombre.length > 20 ? p.nombre.substring(0, 20) + "..." : p.nombre,
    presupuesto: p.presupuesto / 1000000, // Convertir a millones
    avance: p.avance,
  }));

  return (
    <Card className="bg-[var(--bg-surface)] border-[var(--border-default)]">
      <CardHeader>
        <CardTitle className="text-[var(--text-primary)] dark:text-zinc-100">
          Top 5 Proyectos por Presupuesto
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis
              dataKey="nombre"
              stroke="#71717a"
              style={{ fontSize: "12px" }}
            />
            <YAxis
              stroke="#71717a"
              style={{ fontSize: "12px" }}
              label={{
                value: "Millones CLP",
                angle: -90,
                position: "insideLeft",
                fill: "#71717a",
              }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#18181b",
                border: "1px solid #27272a",
                borderRadius: "8px",
              }}
              labelStyle={{ color: "#e4e4e7" }}
              formatter={(value: unknown) => [
                `$${Number(value).toFixed(2)}M`,
                "Presupuesto",
              ]}
            />
            <Bar dataKey="presupuesto" fill="#3b82f6" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
