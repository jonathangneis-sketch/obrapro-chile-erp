"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";
import { TechnicalGlass } from "@/components/kernel/BaseElements";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class EngineeringErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    // Detect hydration errors which are common in Next.js when extensions inject code
    if (
      error.message.includes("hydration") ||
      error.message.includes("Minified React error #418") ||
      error.message.includes("Minified React error #423")
    ) {
      return {
        hasError: true,
        error: new Error(
          "Hydration Mismatch Detected: The UI rendering was disrupted by browser extensions or invalid DOM nesting.",
        ),
      };
    }
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") {
      console.group(`🚨 [EngineeringErrorBoundary] Critical Failure`);
      console.error(`Name:`, error.name);
      console.error(`Message:`, error.message);
      console.error(`Component Stack:`, errorInfo.componentStack);
      console.groupEnd();
    }
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="p-8 border border-red-500/30 bg-red-500/5 backdrop-blur-xl flex flex-col items-center justify-center min-h-[300px] text-center space-y-6 rounded-[2rem] shadow-[0_0_40px_rgba(239,68,68,0.1)]">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
            <AlertTriangle className="w-8 h-8 text-red-500 animate-pulse" />
          </div>
          <div className="space-y-2 max-w-md">
            <h2 className="text-lg md:text-xl font-black text-[var(--text-primary)] dark:text-[var(--text-primary)] uppercase tracking-widest">
              Runtime Protection Triggered
            </h2>
            <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-widest bg-red-500/10 py-1.5 px-3 rounded-lg inline-block">
              {this.state.error?.message ||
                "Ocurrió un error inesperado al calcular o serializar los datos."}
            </p>
          </div>
          <button
            onClick={() => {
              if (this.state.error?.message.includes("Hydration")) {
                window.location.reload();
              } else {
                this.setState({ hasError: false, error: null });
              }
            }}
            className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-colors shadow-lg hover:shadow-red-500/30"
          >
            <RefreshCcw size={14} />{" "}
            {this.state.error?.message.includes("Hydration")
              ? "Force Reload Environment"
              : "Restore Engine Session"}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
