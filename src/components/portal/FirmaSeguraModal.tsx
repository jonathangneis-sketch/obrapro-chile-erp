"use client";

/**
 * Firma con PIN del Portal del Trabajador.
 *
 * Es una firma electrónica SIMPLE (Ley 19.799): el trabajador se identifica con
 * su sesión y su PIN de 6 dígitos, y el sistema deja registrado quién firmó, qué
 * documento, y cuándo. No usa el certificado de un prestador acreditado, por eso
 * el modal dice siempre «simple», sin importar el título que le pase cada pantalla.
 *
 * Hoja desde abajo en el celular y cuadro centrado en pantallas grandes. Con
 * teclado numérico propio (botones de 64 px, pensados para dedos con guantes) y
 * también acepta el teclado físico.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Delete, Loader2, Lock, X } from "lucide-react";
import { BotonIcono } from "@/components/portal/ui";

interface FirmaSeguraModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Recibe el PIN. Si lanza, el modal limpia el PIN y avisa; quien llama muestra el motivo. */
  onSuccess: (pin: string) => Promise<void>;
  title?: string;
  subtitle?: string;
  /** Texto mientras se valida, en tipo oración («Validando tu firma…»). */
  actionText?: string;
}

/**
 * Largo máximo del PIN: 6 dígitos (SEC-02 — antes 4, que son solo 10.000
 * combinaciones y se podían forzar).
 *
 * `LARGO_PIN_MIN` existe porque los PIN ya configurados antes del cambio
 * siguen siendo de 4 dígitos y deben poder verificarse. Por eso el envío
 * automático ocurre a los 6 dígitos, y para un PIN legado de 4 hay un botón
 * "Confirmar" explícito: sin él, teclear 4 dígitos dispararía el envío
 * automático y nunca dejaría llegar a 6.
 */
const LARGO_PIN = 6;
const LARGO_PIN_MIN = 4;

function PanelPin({
  onClose,
  onSuccess,
  title,
  subtitle,
  actionText,
}: Required<Omit<FirmaSeguraModalProps, "isOpen">>) {
  const [pin, setPin] = useState("");
  const [cargando, setCargando] = useState(false);
  const [conError, setConError] = useState(false);
  const enviando = useRef(false);
  const pinRef = useRef("");
  const panel = useRef<HTMLDivElement>(null);

  const enviar = useCallback(
    async (valor: string) => {
      if (enviando.current) return;
      enviando.current = true;
      setCargando(true);
      try {
        await onSuccess(valor);
      } catch {
        pinRef.current = "";
        setPin("");
        setConError(true);
      } finally {
        enviando.current = false;
        setCargando(false);
      }
    },
    [onSuccess],
  );

  // `pinRef` guarda el PIN también fuera de React: el teclado físico y los
  // botones pueden disparar varias pulsaciones antes de volver a dibujar.
  const agregar = useCallback(
    (digito: string) => {
      if (enviando.current || pinRef.current.length >= LARGO_PIN) return;
      setConError(false);
      pinRef.current += digito;
      setPin(pinRef.current);
      // El sexto dígito firma de inmediato: un toque menos con las manos sucias.
      // A 4 dígitos NO se autoenvía — puede ser un PIN legado de 4, y en ese
      // caso el envío lo dispara el botón "Confirmar".
      if (pinRef.current.length === LARGO_PIN) void enviar(pinRef.current);
    },
    [enviar],
  );

  const confirmar = useCallback(() => {
    if (enviando.current || pinRef.current.length < LARGO_PIN_MIN) return;
    setConError(false);
    void enviar(pinRef.current);
  }, [enviar]);

  const borrar = useCallback(() => {
    if (enviando.current) return;
    setConError(false);
    pinRef.current = pinRef.current.slice(0, -1);
    setPin(pinRef.current);
  }, []);

  // Teclado físico (escritorio) y foco dentro del cuadro al abrir.
  useEffect(() => {
    panel.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) agregar(e.key);
      else if (e.key === "Backspace") borrar();
      else if (e.key === "Escape" && !enviando.current) onClose();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [agregar, borrar, onClose]);

  return (
    <>
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-[100] bg-[var(--pt-inverse-bg)]"
        onClick={cargando ? undefined : onClose}
      />

      <div className="pointer-events-none fixed inset-0 z-[101] flex items-end justify-center sm:items-center sm:p-4">
        <motion.div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby="firma-titulo"
          aria-describedby="firma-detalle"
          tabIndex={-1}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="pointer-events-auto relative flex max-h-[100dvh] w-full flex-col overflow-y-auto border border-[var(--pt-ink)] bg-[var(--pt-surface)] outline-none sm:max-w-md"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--pt-ink)] p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pt-border)] text-[var(--pt-text)]">
                <Lock size={19} strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0">
                <h2
                  id="firma-titulo"
                  className="font-display text-[20px] font-bold leading-tight tracking-[-0.01em] text-[var(--pt-text)]"
                >
                  {title}
                </h2>
                <p
                  id="firma-detalle"
                  className="mt-1 text-[14px] leading-relaxed text-[var(--pt-text-soft)]"
                >
                  {subtitle}
                </p>
              </div>
            </div>
            {!cargando && (
              <BotonIcono icono={X} etiqueta="Cerrar" onClick={onClose} />
            )}
          </div>

          <div className="px-4 pt-5">
            <motion.div
              animate={conError ? { x: [-8, 8, -8, 8, 0] } : { x: 0 }}
              transition={{ duration: 0.3 }}
              className="flex justify-center gap-3"
              role="img"
              aria-label={`PIN: ${pin.length} de ${LARGO_PIN} dígitos`}
            >
              {Array.from({ length: LARGO_PIN }, (_, i) => (
                <div
                  key={i}
                  className={`flex h-16 w-14 items-center justify-center border-2 bg-[var(--pt-surface)] ${
                    conError
                      ? "border-[var(--pt-danger)]"
                      : pin.length > i
                        ? "border-[var(--pt-ink)]"
                        : "border-[var(--pt-border)]"
                  }`}
                >
                  {pin.length > i && (
                    <span className="h-3.5 w-3.5 bg-[var(--pt-ink)]" />
                  )}
                </div>
              ))}
            </motion.div>

            <p
              role={conError ? "alert" : undefined}
              className="mt-3 min-h-5 text-center text-[14px] font-semibold text-[var(--pt-danger)]"
            >
              {conError
                ? "No se pudo validar tu PIN. Inténtalo de nuevo."
                : null}
            </p>
          </div>

          <div className="relative p-4">
            {cargando && (
              <div
                role="status"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[var(--pt-surface)] opacity-95"
              >
                <Loader2
                  size={32}
                  className="animate-spin text-[var(--pt-text)]"
                  aria-hidden
                />
                <p className="text-[15px] font-semibold text-[var(--pt-text)]">
                  {actionText}
                </p>
              </div>
            )}

            <div className="mx-auto grid max-w-[300px] grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => agregar(n)}
                  className="flex h-16 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] font-mono text-[24px] font-semibold text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)] active:bg-[var(--pt-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
                >
                  {n}
                </button>
              ))}
              <span aria-hidden />
              <button
                type="button"
                onClick={() => agregar("0")}
                className="flex h-16 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface)] font-mono text-[24px] font-semibold text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)] active:bg-[var(--pt-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
              >
                0
              </button>
              <button
                type="button"
                onClick={borrar}
                disabled={pin.length === 0}
                aria-label="Borrar el último dígito"
                className="flex h-16 items-center justify-center border border-transparent text-[var(--pt-text)] transition-colors hover:bg-[var(--pt-elevated)] disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
              >
                <Delete size={26} aria-hidden />
              </button>
            </div>

            {/* Confirmar — necesario para los PIN legados de 4 dígitos, que ya no
                disparan el envío automático. Con 6 dígitos ya se envió solo, así
                que el botón se oculta para no ofrecer una acción que no hace nada. */}
            {pin.length >= LARGO_PIN_MIN && pin.length < LARGO_PIN && (
              <button
                type="button"
                onClick={confirmar}
                disabled={cargando}
                className="mx-auto mt-3 flex h-14 w-full max-w-[300px] items-center justify-center gap-2 bg-[var(--pt-ink)] px-6 text-[16px] font-bold text-[var(--pt-surface)] transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)] disabled:opacity-50"
              >
                <CheckCircle2 size={20} aria-hidden />
                Confirmar
              </button>
            )}
          </div>

          <p className="border-t border-[var(--pt-border-subtle)] bg-[var(--pt-elevated)] px-4 py-3 text-center text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
            Firma electrónica simple (Ley 19.799). Queda registrado que firmaste
            tú, el documento, la fecha y la hora.
          </p>
        </motion.div>
      </div>
    </>
  );
}

export function FirmaSeguraModal({
  isOpen,
  onClose,
  onSuccess,
  title = "Firma con tu PIN",
  subtitle = "Ingresa tu PIN de 6 dígitos para firmar este documento.",
  actionText = "Validando tu firma…",
}: FirmaSeguraModalProps) {
  // El panel se monta al abrir y se desmonta al cerrar: así el PIN y los
  // errores arrancan siempre limpios, sin efectos que reinicien estado.
  return (
    <AnimatePresence>
      {isOpen && (
        <PanelPin
          key="firma"
          onClose={onClose}
          onSuccess={onSuccess}
          title={title}
          subtitle={subtitle}
          actionText={actionText}
        />
      )}
    </AnimatePresence>
  );
}
