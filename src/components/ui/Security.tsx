"use client"

import { motion, useReducedMotion } from "framer-motion"
import { ShieldCheck, Server, Lock, DatabaseBackup } from "lucide-react"

const D = {
  bg: "#111827",
  surface: "#F0F3F8",
  border: "rgba(200,191,181,0.1)",
  textPri: "#F4F6F9",
  textMut: "#6B7280",
}

const METRICS = [
  { icon: <Server size={20} />, label: "Uptime", value: "99.9%" },
  { icon: <Lock size={20} />, label: "Encriptación", value: "AES-256" },
  { icon: <DatabaseBackup size={20} />, label: "Backups", value: "Diarios" },
  { icon: <ShieldCheck size={20} />, label: "Infra", value: "AWS / GCP" },
]

export function Security() {
  const reduce = useReducedMotion()

  return (
    <section className="py-24 border-t" style={{ background: D.surface, borderColor: D.border }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        <div className="flex flex-col lg:flex-row gap-16 justify-between items-center">
          
          <motion.div 
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8 }}
            className="lg:w-1/3"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 mb-6 rounded-full border text-[11px] font-bold uppercase tracking-widest" style={{ borderColor: D.border, color: D.textPri, background: D.bg }}>
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
              Grado Empresarial
            </div>
            <h2 className="text-3xl font-bold tracking-tight mb-4" style={{ color: D.textPri }}>Seguridad sin concesiones.</h2>
            {/* ⚠ CORREGIDO 18-sep-2026: "redundancia geográfica" implicaba
                multi-región activa que no existe (PITR de Firestore está
                apagado). Se reemplaza por lo que sí es verificable en el
                código: cifrado, control de acceso por rol y aislamiento de
                datos probado con tests automatizados (firestore.rules.test.ts). */}
            <p className="text-[15px] leading-relaxed" style={{ color: D.textMut }}>
              Sabemos que los presupuestos y contratos de tus obras son el activo más crítico. Cifrado en tránsito y en reposo, control de acceso por rol y organización, y aislamiento estricto de datos entre empresas verificado con pruebas automatizadas sobre las reglas de seguridad.
            </p>
          </motion.div>

          <div className="lg:w-3/5 grid grid-cols-2 gap-4">
            {METRICS.map((item, i) => (
              <motion.div
                key={i}
                initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="p-6 rounded-xl border flex flex-col justify-between"
                style={{ background: D.bg, borderColor: D.border }}
              >
                <div className="mb-8" style={{ color: D.textMut }}>{item.icon}</div>
                <div>
                  <div className="text-[12px] font-medium uppercase tracking-wider mb-1" style={{ color: D.textMut }}>{item.label}</div>
                  <div className="text-2xl font-mono tracking-tight" style={{ color: D.textPri }}>{item.value}</div>
                </div>
              </motion.div>
            ))}
          </div>

        </div>

      </div>
    </section>
  )
}
