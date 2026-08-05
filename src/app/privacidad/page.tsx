"use client";

import React, { useState } from "react";
import { Shield, ChevronDown, ChevronUp, ArrowLeft } from "lucide-react";
import Link from "next/link";

const LAST_UPDATED = "Junio 2026";
const CONTACT_EMAIL = "privacidad@obrapro.cl";

interface Section {
  id: string;
  title: string;
  content: React.ReactNode;
}

const sections: Section[] = [
  {
    id: "responsable",
    title: "1. Identificación del responsable",
    content: (
      <div className="space-y-3 text-[var(--text-muted)] text-sm leading-relaxed">
        <p>
          <strong className="text-[var(--text-primary)]">[Razón social]</strong>
          , RUT <strong className="text-[var(--text-primary)]">[__]</strong>,
          con domicilio en{" "}
          <strong className="text-[var(--text-primary)]">[dirección]</strong>,
          Chile (en adelante, &ldquo;ObraPro&rdquo;), es responsable del
          tratamiento de los datos personales recopilados a través de esta
          plataforma.
        </p>
        <p>
          <strong className="text-[var(--text-primary)]">
            Contacto de privacidad:
          </strong>{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-[var(--accent)] hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
    ),
  },
  {
    id: "alcance",
    title: "2. Alcance y doble rol",
    content: (
      <div className="space-y-3 text-[var(--text-muted)] text-sm leading-relaxed">
        <p>
          Esta política aplica a todos los usuarios de la Plataforma y a los
          datos de terceros que las empresas clientes cargan en ella.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <div className="rounded-xl border border-white/10 bg-[var(--bg-surface)]/5 p-4">
            <p className="text-[var(--accent)] font-semibold text-xs uppercase tracking-wider mb-2">
              Responsable
            </p>
            <p className="text-sm">
              Datos de las cuentas de usuarios directos (registro, facturación,
              soporte).
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[var(--bg-surface)]/5 p-4">
            <p className="text-blue-400 font-semibold text-xs uppercase tracking-wider mb-2">
              Encargado de tratamiento
            </p>
            <p className="text-sm">
              Datos de trabajadores, clientes y proveedores que las empresas
              clientes cargan. La empresa cliente es la responsable; ObraPro los
              procesa por su cuenta.
            </p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "datos",
    title: "3. Datos que recopilamos",
    content: (
      <div className="space-y-4 text-[var(--text-muted)] text-sm leading-relaxed">
        <div>
          <p className="font-semibold text-[var(--text-primary)] mb-2">
            3.1 Datos entregados directamente
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>
              Registro y cuenta: nombre, correo electrónico, organización y RUT.
            </li>
            <li>Facturación: datos para emitir documentos tributarios.</li>
            <li>Soporte: contenido de tus comunicaciones con nosotros.</li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-[var(--text-primary)] mb-2">
            3.2 Datos cargados sobre terceros (como encargados)
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>
              Laborales y RRHH: contratos, liquidaciones, asistencia, datos
              previsionales.
            </li>
            <li>
              Financieros y tributarios: facturas, estados de pago, datos de
              clientes y proveedores.
            </li>
          </ul>
          <p className="mt-2 text-xs text-[var(--text-muted)] italic">
            Estos datos pueden incluir categorías sensibles. La empresa cliente
            es responsable de su licitud.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[var(--text-primary)] mb-2">
            3.3 Datos automáticos
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>
              Técnicos: dirección IP, tipo de navegador, identificadores de
              sesión.
            </li>
            <li>
              De uso: páginas visitadas, acciones, registros de auditoría (audit
              logs).
            </li>
          </ul>
        </div>
      </div>
    ),
  },
  {
    id: "finalidades",
    title: "4. Finalidades y base de licitud",
    content: (
      <div className="text-[var(--text-muted)] text-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left py-2 pr-4 text-[var(--text-primary)] font-semibold">
                  Finalidad
                </th>
                <th className="text-left py-2 text-[var(--text-primary)] font-semibold">
                  Base de licitud (Ley 21.719)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {[
                ["Crear y administrar tu cuenta", "Ejecución del contrato"],
                [
                  "Prestar las funciones de la Plataforma",
                  "Ejecución del contrato",
                ],
                [
                  "Procesar datos de RRHH/tributarios",
                  "Instrucción del responsable (encargo)",
                ],
                ["Facturación y cumplimiento tributario", "Obligación legal"],
                [
                  "Soporte y comunicaciones del servicio",
                  "Ejecución del contrato / interés legítimo",
                ],
                [
                  "Seguridad, prevención de fraude y auditoría",
                  "Interés legítimo",
                ],
                ["Comunicaciones de marketing", "Consentimiento (revocable)"],
              ].map(([f, b]) => (
                <tr key={f}>
                  <td className="py-2 pr-4">{f}</td>
                  <td className="py-2 text-[var(--text-muted)]">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--text-muted)] italic">
          No usamos los datos de trabajadores o clientes que cargas para fines
          propios distintos de prestar el servicio.
        </p>
      </div>
    ),
  },
  {
    id: "seguridad",
    title: "5. Cómo protegemos los datos",
    content: (
      <ul className="space-y-2 text-[var(--text-muted)] text-sm leading-relaxed list-disc list-inside ml-2">
        <li>
          <strong className="text-[var(--text-primary)]">
            Aislamiento multi-tenant:
          </strong>{" "}
          cada organización accede únicamente a sus datos, aislados a nivel de
          base de datos mediante reglas basadas en custom claims JWT.
        </li>
        <li>
          <strong className="text-[var(--text-primary)]">Cifrado:</strong> datos
          en tránsito (TLS) y en reposo (cifrado de Google Cloud / Firebase).
        </li>
        <li>
          <strong className="text-[var(--text-primary)]">
            Control de acceso:
          </strong>{" "}
          autenticación por Google / correo, roles internos (owner / editor /
          lector) y audit logs inmutables.
        </li>
        <li>
          <strong className="text-[var(--text-primary)]">Minimización:</strong>{" "}
          solo recopilamos los datos necesarios para las finalidades declaradas.
        </li>
      </ul>
    ),
  },
  {
    id: "subprocesadores",
    title: "6. Subprocesadores",
    content: (
      <div className="text-[var(--text-muted)] text-sm leading-relaxed space-y-3">
        <p>
          Para operar usamos proveedores que tratan datos por nuestra cuenta:
        </p>
        <ul className="list-disc list-inside ml-2 space-y-1">
          <li>
            <strong className="text-[var(--text-primary)]">
              Google Firebase / Google Cloud Platform
            </strong>{" "}
            — base de datos, autenticación, almacenamiento. Región:{" "}
            <code className="text-[var(--accent)]">southamerica-west1</code>{" "}
            (Santiago, Chile).
          </li>
          <li>Proveedor de email transaccional (cuando se integre).</li>
        </ul>
        <p className="text-xs text-[var(--text-muted)] italic">
          Lista completa de subprocesadores disponible a solicitud.
        </p>
      </div>
    ),
  },
  {
    id: "derechos",
    title: "7. Tus derechos (ARCO+ — Ley 21.719)",
    content: (
      <div className="text-[var(--text-muted)] text-sm leading-relaxed space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {[
            "Acceso",
            "Rectificación",
            "Supresión",
            "Oposición",
            "Portabilidad",
            "Bloqueo",
          ].map((d) => (
            <div
              key={d}
              className="rounded-lg border border-white/10 bg-[var(--bg-surface)]/5 px-3 py-2 text-center text-sm"
            >
              {d}
            </div>
          ))}
        </div>
        <p>
          Para ejercerlos, escribe a{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-[var(--accent)] hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
          . Responderemos en los plazos legales.
        </p>
        <p>
          A partir del{" "}
          <strong className="text-[var(--text-primary)]">
            1 de diciembre de 2026
          </strong>{" "}
          podrás también reclamar ante la{" "}
          <strong className="text-[var(--text-primary)]">
            Agencia de Protección de Datos Personales
          </strong>{" "}
          (Ley 21.719).
        </p>
      </div>
    ),
  },
  {
    id: "brechas",
    title: "8. Notificación de brechas",
    content: (
      <p className="text-[var(--text-muted)] text-sm leading-relaxed">
        Conforme a la Ley 21.719, ante una vulneración que afecte datos
        personales y represente riesgo para los titulares, notificaremos a la
        Agencia de Protección de Datos Personales y a los afectados{" "}
        <strong className="text-[var(--text-primary)]">
          dentro de 72 horas
        </strong>{" "}
        de tomar conocimiento.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "9. Cookies",
    content: (
      <p className="text-[var(--text-muted)] text-sm leading-relaxed">
        Usamos únicamente cookies{" "}
        <strong className="text-[var(--text-primary)]">
          estrictamente necesarias
        </strong>{" "}
        para mantener la sesión (cookie{" "}
        <code className="text-[var(--accent)]">__session</code>) y garantizar la
        seguridad. No usamos cookies publicitarias de terceros.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "10. Cambios a esta política",
    content: (
      <p className="text-[var(--text-muted)] text-sm leading-relaxed">
        Publicaremos la versión vigente con su fecha de actualización. Ante
        cambios sustanciales, lo comunicaremos por medios razonables (email o
        aviso en la Plataforma).
      </p>
    ),
  },
];

function AccordionSection({ section }: { section: Section }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-white/10 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[var(--bg-surface)]/5 transition-colors"
      >
        <span className="text-[var(--text-primary)] font-medium text-sm">
          {section.title}
        </span>
        {open ? (
          <ChevronUp
            size={16}
            className="text-[var(--text-muted)] flex-shrink-0"
          />
        ) : (
          <ChevronDown
            size={16}
            className="text-[var(--text-muted)] flex-shrink-0"
          />
        )}
      </button>
      {open && (
        <div className="px-5 pb-5 border-t border-white/5 pt-4">
          {section.content}
        </div>
      )}
    </div>
  );
}

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
      <div className="absolute inset-0 bg-gradient-to-b from-[#1a110a] via-black to-black pointer-events-none" />

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-10">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] text-sm mb-8 transition-colors"
          >
            <ArrowLeft size={14} />
            Volver
          </Link>

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 border border-[var(--accent)]/20 flex items-center justify-center">
              <Shield size={18} className="text-[var(--accent)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                Política de Privacidad
              </h1>
              <p className="text-[var(--text-muted)] text-xs mt-0.5">
                ObraPro Chile · Última actualización: {LAST_UPDATED}
              </p>
            </div>
          </div>

          {/* Aviso Ley 21.719 */}
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3 text-sm text-blue-300">
            <span className="font-semibold text-blue-200">Marco legal:</span>{" "}
            Ley N° 19.628 (vigente) y Ley N° 21.719 (entrada en vigor el{" "}
            <strong>1 de diciembre de 2026</strong>). Esta política está
            redactada anticipando el nuevo marco.
          </div>
        </div>

        {/* Resumen ejecutivo */}
        <div className="rounded-xl border border-white/10 bg-[var(--bg-surface)]/5 px-5 py-4 mb-6 text-sm text-[var(--text-muted)] leading-relaxed">
          <p className="font-semibold text-[var(--text-primary)] mb-2">
            En resumen
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>
              Tus datos de cuenta los usamos para prestar el servicio, nada más.
            </li>
            <li>
              Los datos de tus trabajadores o clientes que cargas los tratamos
              solo por tu instrucción — tú eres el responsable, nosotros el
              encargado.
            </li>
            <li>
              Cada organización está completamente aislada: nadie de otra
              empresa puede ver tus datos.
            </li>
            <li>
              Puedes pedir acceso, rectificación o supresión en cualquier
              momento escribiendo a{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-[var(--accent)] hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </li>
          </ul>
        </div>

        {/* Secciones acordeón */}
        <div className="space-y-2">
          {sections.map((s) => (
            <AccordionSection key={s.id} section={s} />
          ))}
        </div>

        {/* Footer */}
        <div className="mt-10 pt-6 border-t border-white/10 text-center">
          <p className="text-[var(--text-secondary)] text-xs">
            ¿Tienes una empresa cliente y necesitas el Contrato de Encargo de
            Tratamiento (DPA)?{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-[var(--accent)] hover:underline"
            >
              Contáctanos
            </a>
            .
          </p>
          <p className="text-[var(--text-secondary)] text-xs mt-2">
            © {new Date().getFullYear()} ObraPro Chile ·{" "}
            <Link
              href="/login"
              className="hover:text-[var(--text-muted)] transition-colors"
            >
              Ingresar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
