"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  icon?: React.ReactNode;
}

export function KPICard({ title, value, subtitle, trend, icon }: KPICardProps) {
  return (
    <Card className="min-w-0 bg-[var(--bg-surface)] border-[var(--border-default)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="min-w-0 break-words text-sm font-medium text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
          {title}
        </CardTitle>
        {icon && <div className="shrink-0 text-[var(--text-secondary)]">{icon}</div>}
      </CardHeader>
      <CardContent>
        <div className="break-words text-2xl font-bold tabular-nums text-[var(--text-primary)]">
          {value}
        </div>

        {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-1">{subtitle}</p>}

        {trend && (
          <div className="flex items-center mt-2 text-xs">
            {trend.isPositive ? (
              <TrendingUp className="w-3 h-3 text-[var(--status-success)] mr-1" />
            ) : trend.value === 0 ? (
              <Minus className="w-3 h-3 text-[var(--text-secondary)] mr-1" />
            ) : (
              <TrendingDown className="w-3 h-3 text-[var(--status-error)] mr-1" />
            )}
            <span
              className={
                trend.isPositive
                  ? "text-[var(--status-success)]"
                  : trend.value === 0
                    ? "text-[var(--text-secondary)]"
                    : "text-[var(--status-error)]"
              }
            >
              {Math.abs(trend.value)}% vs mes anterior
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
