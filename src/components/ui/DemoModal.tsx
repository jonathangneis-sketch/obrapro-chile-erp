"use client"

import { useCallback, useId, useRef, useState, type FormEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { CheckCircle2, Loader2, X } from "lucide-react"
import {
  LEAD_LIMITES,
  erroresPorCampo,
  leadSchema,
  type LeadOrigen,
} from "@/components/landing/leadSchema"
import { useDialogo } from "@/components/landing/useDialogo"

interface DemoModalProps {
  isOpen: boolean
  onClose: () => void
  initialEmail?: string
  /** Botón de la landing que abrió el formulario (se guarda con el lead). */
  origen?: LeadOrigen
}

type Estado = "idle" | "enviando" | "exito" | "error"

/**
 * "Agenda una demo". Envía a POST /api/leads (validación zod, rate limit y
 * honeypot en el servidor). Estados reales: el éxito solo se muestra si el
 * servidor confirmó el guardado; si falla, el usuario lo ve y puede reintentar o
 * escribir al correo de contacto.
 */
export function DemoModal({ isOpen, onClose, initialEmail = "", origen = "otro" }: DemoModalProps) {
  const idBase = useId()
  const tituloId = `${idBase}-titulo`
  const descId = `${idBase}-desc`
  const reducir = useReducedMotion()
  const panel = useRef<HTMLDivElement>(null)

  const [email, setEmail] = useState(initialEmail)
  const [empresa, setEmpresa] = useState("")
  const [nombre, setNombre] = useState("")
  const [website, setWebsite] = useState("") // honeypot
  const [estado, setEstado] = useState<Estado>("idle")
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [mensajeError, setMensajeError] = useState("")

  const cerrar = useCallback(() => {
    if (estado === "enviando") return
    onClose()
  }, [estado, onClose])

  useDialogo(isOpen, panel, cerrar)

  // Al terminar la animación de salida el formulario vuelve a su estado inicial,
  // así cada apertura parte limpia (salvo el correo, que puede venir precargado).
  const reiniciar = useCallback(() => {
    setEstado("idle")
    setErrores({})
    setMensajeError("")
    setEmail(initialEmail)
    setEmpresa("")
    setNombre("")
    setWebsite("")
  }, [initialEmail])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (estado === "enviando") return

    const parsed = leadSchema.safeParse({ email, empresa, nombre, origen, website })
    if (!parsed.success) {
      setErrores(erroresPorCampo(parsed.error))
      setEstado("idle")
      return
    }
    setErrores({})
    setMensajeError("")
    setEstado("enviando")

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, empresa, nombre, origen, website }),
      })
      if (res.ok) {
        setEstado("exito")
        return
      }
      const cuerpo: { error?: string; campos?: Record<string, string> } = await res.json().catch(() => ({}))
      if (res.status === 400 && cuerpo.campos) setErrores(cuerpo.campos)
      setMensajeError(
        cuerpo.error ?? "No pudimos registrar tu solicitud. Escríbenos a contacto@obrapro.cl.",
      )
      setEstado("error")
    } catch {
      setMensajeError("No pudimos conectar. Revisa tu conexión o escríbenos a contacto@obrapro.cl.")
      setEstado("error")
    }
  }

  const campo = (nombreCampo: string) => ({
    "aria-invalid": errores[nombreCampo] ? (true as const) : undefined,
    "aria-describedby": errores[nombreCampo] ? `${idBase}-${nombreCampo}-error` : undefined,
  })

  return (
    <AnimatePresence onExitComplete={reiniciar}>
      {isOpen && (
        <>
          <motion.div
            key="fondo"
            initial={reducir ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[210]"
            style={{ background: "rgba(10,10,10,0.6)" }}
            onClick={cerrar}
            aria-hidden="true"
          />
          <motion.div
            key="dialogo"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
            aria-describedby={descId}
            initial={reducir ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed left-1/2 top-1/2 z-[211] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 sm:p-6"
            style={{
              maxHeight: "calc(100dvh - 2rem)",
              background: "var(--lp-surface)",
              color: "var(--lp-text)",
              border: "2px solid var(--lp-rule)",
            }}
          >
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar"
              className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center"
              style={{ color: "var(--lp-ink)" }}
            >
              <X size={20} aria-hidden="true" />
            </button>

            {estado !== "exito" ? (
              <form onSubmit={enviar} noValidate className="space-y-5">
                <div className="pr-10">
                  <p className="lp-label mb-3">Demo</p>
                  <h2 id={tituloId} className="lp-h3" style={{ fontSize: "1.375rem" }}>
                    Agenda una demo
                  </h2>
                  <p id={descId} className="lp-body mt-2">
                    Déjanos tus datos y el equipo de ObraPro se pondrá en contacto contigo para
                    coordinar una conversación de 30 minutos.
                  </p>
                </div>

                <div>
                  <label htmlFor={`${idBase}-email`} className="lp-field-label">
                    Correo
                  </label>
                  <input
                    id={`${idBase}-email`}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    maxLength={LEAD_LIMITES.email}
                    value={email}
                    onChange={(ev) => setEmail(ev.target.value)}
                    placeholder="nombre@empresa.cl"
                    className="lp-field"
                    {...campo("email")}
                  />
                  {errores.email && (
                    <p id={`${idBase}-email-error`} className="lp-error-text mt-1.5">
                      {errores.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor={`${idBase}-empresa`} className="lp-field-label">
                    Empresa
                  </label>
                  <input
                    id={`${idBase}-empresa`}
                    name="empresa"
                    type="text"
                    autoComplete="organization"
                    required
                    maxLength={LEAD_LIMITES.empresa}
                    value={empresa}
                    onChange={(ev) => setEmpresa(ev.target.value)}
                    placeholder="Constructora ABC SpA"
                    className="lp-field"
                    {...campo("empresa")}
                  />
                  {errores.empresa && (
                    <p id={`${idBase}-empresa-error`} className="lp-error-text mt-1.5">
                      {errores.empresa}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor={`${idBase}-nombre`} className="lp-field-label">
                    Tu nombre <span style={{ color: "var(--lp-muted)", fontWeight: 400 }}>(opcional)</span>
                  </label>
                  <input
                    id={`${idBase}-nombre`}
                    name="nombre"
                    type="text"
                    autoComplete="name"
                    maxLength={LEAD_LIMITES.nombre}
                    value={nombre}
                    onChange={(ev) => setNombre(ev.target.value)}
                    className="lp-field"
                    {...campo("nombre")}
                  />
                  {errores.nombre && (
                    <p id={`${idBase}-nombre-error`} className="lp-error-text mt-1.5">
                      {errores.nombre}
                    </p>
                  )}
                </div>

                {/* Honeypot: invisible y fuera del orden de tabulación. Solo un bot lo rellena. */}
                <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                  <label htmlFor={`${idBase}-website`}>Sitio web</label>
                  <input
                    id={`${idBase}-website`}
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(ev) => setWebsite(ev.target.value)}
                  />
                </div>

                {estado === "error" && (
                  <p role="alert" className="lp-error-text" style={{ borderLeft: "3px solid var(--lp-error)", paddingLeft: "0.75rem" }}>
                    {mensajeError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={estado === "enviando"}
                  aria-busy={estado === "enviando"}
                  className="lp-btn lp-btn--primary w-full"
                >
                  {estado === "enviando" ? (
                    <>
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                      Enviando…
                    </>
                  ) : estado === "error" ? (
                    "Reintentar"
                  ) : (
                    "Solicitar demo"
                  )}
                </button>

                <p className="text-[0.8125rem] leading-snug" style={{ color: "var(--lp-muted)" }}>
                  Usamos tus datos solo para contactarte por esta solicitud. Revisa nuestra{" "}
                  <a href="/legal/privacidad" className="underline underline-offset-2" style={{ color: "var(--lp-text)" }}>
                    Política de Privacidad
                  </a>
                  .
                </p>
              </form>
            ) : (
              <div role="status" className="space-y-4 py-4 pr-10">
                <CheckCircle2 size={32} style={{ color: "var(--lp-ok)" }} aria-hidden="true" />
                <h2 id={tituloId} className="lp-h3" style={{ fontSize: "1.375rem" }}>
                  Recibimos tu solicitud
                </h2>
                <p id={descId} className="lp-body">
                  Te escribiremos a <strong style={{ color: "var(--lp-text)" }}>{email.trim().toLowerCase()}</strong> para
                  coordinar la demo.
                </p>
                <button type="button" onClick={onClose} className="lp-btn lp-btn--secondary w-full">
                  Cerrar
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
