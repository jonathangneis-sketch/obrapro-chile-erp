import React from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] selection:bg-[var(--accent)] selection:text-[var(--text-primary)]">
      {/* Header */}
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-base)]/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Shield className="text-[var(--accent)]" size={20} />
            <span className="font-bold text-[15px] tracking-tight">
              Obra<span className="text-[var(--accent)]">PRO</span> Privacidad
            </span>
          </Link>
          <Link prefetch={false}
            href="/login"
            className="flex min-h-11 items-center gap-2 px-1 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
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
            Cumplimiento: Ley N° 21.719 (Chile) — vigente a partir del 15 de
            octubre de 2027 (Ley 21.855). ObraPro adecuó sus prácticas de tratamiento de
            datos a esta ley de forma anticipada a su entrada en vigencia.
          </p>
        </div>

        <div className="space-y-8 text-[var(--text-muted)] text-sm leading-relaxed">
          <div className="bg-[var(--bg-surface)]/5 border border-[var(--border-default)] rounded-lg p-5 mb-8">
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
                <strong>Datos Operativos:</strong> RUTs, nombres y apellidos,
                sueldo base, tipo de contrato y jornada, fecha de ingreso,
                asistencia, organismo administrador de mutualidad (ACHS/IST/
                Mutual de Seguridad CChC/ISL), AFP y sistema de salud
                (Fonasa/Isapre) — siempre que el Responsable del Tratamiento
                (la constructora) los ingrese para la gestión de su personal.
              </li>
              <li>
                <strong>Datos Adicionales del Contrato (opcionales):</strong>{" "}
                nacionalidad, fecha de nacimiento, estado civil, datos
                bancarios para el pago de sueldo, contacto de emergencia,
                tramo de asignación familiar y condición de discapacidad
                (Ley 21.015) — el Cliente decide si los completa; no son
                obligatorios para operar el sistema.
              </li>
              <li>
                <strong>Datos de Prevención de Riesgos:</strong> firma de
                Obligación de Informar (ODI), entrega de Elementos de
                Protección Personal (EPP) y sus tallas. ObraPro{" "}
                <strong>no almacena fichas ni historiales médicos</strong> de
                los trabajadores — solo el organismo mutual al que están
                afiliados.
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
              3bis. Terceros que procesan información (subencargados). Encargados de tratamiento actuales: Google LLC (Gemini) para asistencia con IA.
            </h2>
            <p>
              Para las funciones de análisis inteligente de documentos (por
              ejemplo, la revisión automática de bases de licitación), ObraPro
              envía el contenido del documento a Google Gemini PBC, proveedor del
              modelo de lenguaje utilizado, para su procesamiento. Google Gemini
              actúa como subencargado del tratamiento bajo instrucciones de
              ObraPro y, conforme a sus términos de servicio para uso vía API,
              no utiliza el contenido enviado para entrenar sus modelos. Esta
              transferencia internacional de datos se realiza únicamente para
              prestar la funcionalidad solicitada por el usuario, con las
              medidas de seguridad contractuales correspondientes.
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
            {/* ⚠ CORREGIDO 18-sep-2026: esta sección prometía un botón
                "Eliminar Cuenta y Datos" en Configuración → Perfil de
                Empresa. Verificado contra el código real
                (dashboard/empresa/perfil/page.tsx): ese botón NO existe, solo
                hay "Guardar Cambios". Publicar un derecho legal que no se
                puede ejercer con un clic es peor que no tenerlo — se
                reemplaza por el canal que sí existe hoy (soporte), y la
                construcción del botón de autoservicio queda como tarea
                aparte, con confirmación explícita antes de ejecutar un
                borrado irreversible. */}
            <p className="mt-2">
              <strong>Derecho al Olvido:</strong> El Cliente puede solicitar la
              eliminación de sus datos y los de su organización escribiendo a{" "}
              <a href="mailto:contacto@obrapro.cl" className="underline">
                contacto@obrapro.cl
              </a>
              . Verificaremos su identidad y le confirmaremos por escrito antes
              de ejecutar el borrado, dado su carácter irreversible. Si el
              Cliente es el único miembro de su organización, la eliminación
              alcanza todos los datos de la organización (proyectos,
              trabajadores, liquidaciones, documentos) además de la cuenta de
              acceso; si tiene otros miembros, se elimina únicamente la cuenta
              y membresía de quien ejerce el derecho.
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
