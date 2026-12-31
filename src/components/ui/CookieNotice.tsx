"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { B2BButton } from "@/components/b2b/B2BButton";

const STORAGE_KEY = "obrapro:cookie-notice-visto";

/**
 * Pantallas públicas sin sesión: no usan cookies y el aviso taparía el botón de
 * firmar en el celular del trabajador.
 */
const SIN_AVISO = /^\/(firma|verificar-registro)\//;

/**
 * Aviso de cookies — NO es un banner de consentimiento con "Aceptar/Rechazar".
 *
 * ObraPro no usa Google Analytics, píxeles de publicidad ni ningún otro
 * rastreador de terceros (verificado: cero dependencias de analítica en
 * package.json) — solo la cookie `__session` (sesión) y `guest_session`/
 * `session_active` (autenticación), estrictamente necesarias para que la
 * plataforma funcione. Bajo ese escenario, un banner de "Aceptar/Rechazar
 * cookies" no tiene nada real que ofrecer para rechazar — sería una opción
 * falsa, el mismo tipo de teatro que el resto de esta auditoría eliminó en
 * otros lugares. Este aviso informa, no pide un consentimiento que la ley
 * no exige para cookies estrictamente necesarias.
 *
 * Si en el futuro se agrega analítica o marketing con cookies opcionales,
 * ESTE es el componente a reemplazar por un gestor de consentimiento real
 * (con Aceptar/Rechazar de verdad).
 */
export function CookieNotice() {
  const [visible, setVisible] = useState(false);
  const ruta = usePathname();

  useEffect(() => {
    // Gate deliberado post-montaje: localStorage no existe en el render de
    // servidor (SSR), así que el estado inicial siempre es `false` en
    // ambos lados para evitar un mismatch de hidratación, y solo se
    // habilita el aviso una vez montado en el cliente.
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setVisible(true);
      }
    } catch {
      // localStorage no disponible (modo privado estricto, etc.) — no mostrar.
    }
  }, []);

  const cerrar = () => {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // no-op
    }
  };

  if (!visible || SIN_AVISO.test(ruta ?? "")) return null;

  return (
    <div
      role="status"
      data-bloquea-recorrido=""
      style={{
        position: "fixed",
        bottom: "1rem",
        left: "1rem",
        right: "1rem",
        maxWidth: 480,
        margin: "0 auto",
        zIndex: 200,
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 16,
        padding: "14px 16px",
        boxShadow: "0 8px 32px rgba(0,0,0,0.16)",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        flexWrap: "wrap",
      }}
    >
      <p
        style={{
          flex: 1,
          minWidth: 220,
          margin: 0,
          fontSize: "12.5px",
          color: "var(--text-secondary)",
          lineHeight: 1.5,
        }}
      >
        Usamos solo cookies esenciales para mantener tu sesión — no
        rastreamos tu actividad ni usamos cookies de publicidad.{" "}
        <Link
          href="/legal/privacidad"
          style={{ color: "var(--primary)", fontWeight: 700 }}
        >
          Ver política de privacidad
        </Link>
      </p>
      <B2BButton type="button" onClick={cerrar} tamano="md">
        Entendido
      </B2BButton>
    </div>
  );
}
