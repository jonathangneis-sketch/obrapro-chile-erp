import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Scale } from 'lucide-react';

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#FF6B00] selection:text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Scale className="text-[#FF6B00]" size={20} />
            <span className="font-bold text-[15px] tracking-tight">OBRA<span className="text-[#FF6B00]">PRO</span> Legal</span>
          </Link>
          <Link href="/login" className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={16} /> Volver
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-12">
          <h1 className="text-3xl font-bold mb-4 tracking-tight">Términos de Servicio (B2B)</h1>
          <p className="text-gray-400 text-sm">Última actualización: Junio 2026</p>
        </div>

        <div className="space-y-8 text-gray-300 text-sm leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-white mb-3">1. Naturaleza del Servicio</h2>
            <p>
              ObraPro es un software de planificación, gestión y cálculo (Software as a Service - SaaS) diseñado exclusivamente para empresas, contratistas y profesionales del sector de la construcción (B2B). ObraPro proporciona herramientas de cálculo normativo y seguimiento de obra como asistencia técnica.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">2. Limitación de Responsabilidad</h2>
            <div className="bg-[#FF6B00]/10 border border-[#FF6B00]/20 rounded-lg p-5 text-[#FF6B00] mb-4">
              <strong>CLÁUSULA CRÍTICA DE EXENCIÓN:</strong> ObraPro es una herramienta de asistencia algorítmica. La responsabilidad final y legal sobre presupuestos, certificaciones SEC, cálculos estructurales, resoluciones sanitarias, firmas del Libro de Obras e información enviada a la Dirección del Trabajo recae estrictamente y de manera indelegable en el usuario profesional y/o la empresa constructora que aprueba y emite los documentos.
            </div>
            <p>
              En ningún caso ObraPro, sus fundadores o desarrolladores serán responsables por multas, paralizaciones de obra, accidentes, errores de presupuesto, o pérdidas de lucro cesante derivados del uso de la plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">3. Nivel de Servicio (SLA)</h2>
            <p>
              ObraPro se esfuerza por mantener un 99.0% de tiempo de actividad (uptime) mensual. Las interrupciones por mantenimiento programado o caídas de proveedores de infraestructura (Google Cloud Platform) son consideradas casos de fuerza mayor. ObraPro no indemnizará por indisponibilidad temporal del sistema.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">4. Propiedad de la Información</h2>
            <p>
              Toda la información operativa (planos, itemizados, bases de datos de trabajadores) ingresada por el Cliente es propiedad exclusiva del Cliente. El Cliente otorga a ObraPro una licencia de uso estrictamente limitada a lo necesario para operar, almacenar y mostrar los datos en la plataforma, y entrenar sus módulos de asistencia por IA internos de forma anónima. En caso de no pago de la suscripción mensual, ObraPro se reserva el derecho de suspender temporalmente el acceso hasta regularizar la deuda.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">5. Jurisdicción</h2>
            <p>
              Este acuerdo se rige por las leyes de la República de Chile. Cualquier disputa, controversia o reclamación que surja del presente contrato se resolverá mediante arbitraje en el Centro de Arbitraje y Mediación (CAM) de Santiago.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
