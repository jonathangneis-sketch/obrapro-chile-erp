import React from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] selection:bg-[var(--accent)] selection:text-[var(--text-primary)]">
      {/* Header */}
      <header className="border-b border-white/10 bg-[var(--bg-base)]/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Shield className="text-[var(--accent)]" size={20} />
            <span className="font-bold text-[15px] tracking-tight">
              OBRA<span className="text-[var(--accent)]">PRO</span> Privacidad
            </span>
          </Link>
          <Link
            href="/login"
            className="flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft size={16} /> Volver
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-12">
          <h1 className="text-3xl font-bold mb-4 tracking-tight">
            Política de Privacidad
          </h1>
          <p className="text-[var(--text-muted)] text-sm">
            Cumplimiento: Ley N° 21.719 (Chile)
          </p>
        </div>

        <div className="space-y-8 text-[var(--text-muted)] text-sm leading-relaxed">
          <div className="bg-[var(--bg-surface)]/5 border border-white/10 rounded-lg p-5 mb-8">
            <p className="font-medium text-[var(--text-primary)] mb-2">
              Declaración de Responsabilidad
            </p>
            <p>
              Bajo la legislación chilena (Ley 21.719), el Cliente (la empresa
              constructora o profesional) actúa como{" "}
              <strong>Responsable del Tratamiento</strong> de los datos de sus
              trabajadores y subcontratos ingresados a la plataforma. ObraPro
              actúa exclusivamente como{" "}
              <strong>Encargado del Tratamiento</strong>, proveyendo la
              infraestructura para el almacenamiento y cálculo.
            </p>
          </div>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              1. Información que Recopilamos
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Datos de Cuenta y Consentimiento:</strong> Correo
                electrónico, nombre de la empresa, RUT de la empresa y nombre
                del administrador. Además, para efectos de auditoría legal y
                prueba de consentimiento expreso (Ley 21.719), el sistema
                registra metadatos al momento del registro, tales como la fecha,
                hora y dirección IP desde la cual se aceptan los Términos de
                Servicio.
              </li>
              <li>
                <strong>Datos Operativos:</strong> RUTs de trabajadores,
                nombres, sueldos base, contratos, asistencias y antecedentes
                médicos mutuales, siempre y cuando el Responsable del
                Tratamiento (la constructora) los ingrese para la gestión de su
                personal.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              2. Uso de la Información
            </h2>
            <p>
              Utilizamos los datos exclusivamente para prestar el servicio del
              ERP (generar contratos, cálculos de horas extras, finiquitos,
              estados de pago y reportes). ObraPro no vende, arrienda ni
              transfiere comercialmente bases de datos personales a terceros
              bajo ninguna circunstancia.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              3. Seguridad y Retención (Google Cloud)
            </h2>
            <p>
              Toda la información es almacenada y procesada a través de la
              infraestructura de Google Cloud (Firebase), utilizando
              encriptación AES-256 en reposo y TLS 1.2+ en tránsito. El acceso a
              los datos está resguardado mediante tokens de autenticación (JWT)
              y reglas estrictas de bases de datos que previenen el acceso entre
              empresas (Multi-tenancy).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              4. Derechos ARCOP y Borrado de Datos
            </h2>
            <p>
              De acuerdo a la ley, usted y sus trabajadores gozan de los
              derechos de Acceso, Rectificación, Cancelación, Oposición y
              Portabilidad (ARCOP).
            </p>
            <p className="mt-2">
              <strong>Derecho al Olvido:</strong> El Cliente puede ejercer su
              derecho de eliminación de datos utilizando la opción “Eliminar
              Cuenta y Datos” disponible en el panel de Configuración {"->"}{" "}
              Perfil de Empresa de ObraPro. Esta acción destruirá
              irreversiblemente el acceso de autenticación y ofuscará
              permanentemente los datos sensibles.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              5. Notificación de Brechas de Seguridad
            </h2>
            <p>
              En el improbable caso de una brecha de ciberseguridad que
              comprometa bases de datos no encriptadas, ObraPro se compromete a
              notificar a los clientes afectados y a la Agencia de Protección de
              Datos Personales en un plazo no superior a 72 horas desde la
              detección del incidente.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
