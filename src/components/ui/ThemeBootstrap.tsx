/**
 * src/components/ui/ThemeBootstrap.tsx
 *
 * Client Component puente entre AuthContext y ThemeProvider.
 *
 * Patron: AuthProvider (Server-compatible) > ThemeBootstrap (Client) > ThemeProvider
 *
 * Por que este archivo existe:
 *  - layout.tsx es un Server Component: no puede usar hooks.
 *  - ThemeProvider necesita el uid del usuario (de AuthContext) para sincronizar Firestore.
 *  - La unica forma de leer AuthContext es desde un Client Component.
 *  - ThemeBootstrap actua como adaptador: lee uid de Auth y lo pasa al ThemeProvider.
 */
"use client";

import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";

interface ThemeBootstrapProps {
  children: React.ReactNode;
}

export function ThemeBootstrap({ children }: ThemeBootstrapProps) {
  const { user } = useAuth();
  // user.uid solo cuando esta autenticado con cuenta real (no anonimo)
  const uid = user && !user.isAnonymous ? user.uid : null;

  return <ThemeProvider uid={uid}>{children}</ThemeProvider>;
}
