import Link from "next/link"
import Image from "next/image"
import { MapPin, Mail, Phone } from "lucide-react"
import { toast } from "sonner"

const D = {
  bg: "#111827",
  surface: "#F0F3F8",
  border: "rgba(200,191,181,0.1)",
  textPri: "#F4F6F9",
  textMut: "#6B7280",
  accent: "#FF6B2B",
}

export function Footer() {
  const handleComingSoon = (e: React.MouseEvent) => {
    e.preventDefault();
    toast.info("Esta sección estará disponible próximamente. ¡Pide tu demo mientras tanto!");
  };

  return (
    <footer className="pt-24 pb-12 border-t" style={{ background: D.bg, borderColor: D.border }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-16">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: D.accent }}>
                <span className="text-[12px] font-bold text-white">OP</span>
              </div>
              <span className="font-bold text-[18px] tracking-tight" style={{ color: D.textPri }}>ObraPro Chile</span>
            </div>
            <p className="text-[14px] leading-relaxed max-w-xs mb-8" style={{ color: D.textMut }}>
              El Sistema Operativo de la Construcción. Centralizamos presupuestos, programación, control de terreno y normativa en un solo entorno de alta precisión.
            </p>
          </div>

          <div>
            <h4 className="text-[13px] font-bold uppercase tracking-widest mb-6" style={{ color: D.textPri }}>Producto</h4>
            <ul className="space-y-4 text-[14px]" style={{ color: D.textMut }}>
              <li><Link href="#architecture" className="hover:opacity-70 transition-opacity">Estudio y Propuesta</Link></li>
              <li><Link href="#architecture" className="hover:opacity-70 transition-opacity">Control de Terreno</Link></li>
              <li><Link href="#architecture" className="hover:opacity-70 transition-opacity">Ingeniería y Normativa</Link></li>
              <li><Link href="#integrations" className="hover:opacity-70 transition-opacity">Integraciones API</Link></li>
              <li><Link href="#pricing" className="hover:opacity-70 transition-opacity">Precios</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[13px] font-bold uppercase tracking-widest mb-6" style={{ color: D.textPri }}>Compañía</h4>
            <ul className="space-y-4 text-[14px]" style={{ color: D.textMut }}>
              <li><a href="#" onClick={handleComingSoon} className="hover:opacity-70 transition-opacity">Quiénes Somos</a></li>
              <li><a href="#" onClick={handleComingSoon} className="hover:opacity-70 transition-opacity">Casos de Éxito</a></li>
              <li><a href="#" onClick={handleComingSoon} className="hover:opacity-70 transition-opacity">Blog Técnico</a></li>
              {/* ⚠ CORREGIDO 18-sep-2026: a diferencia de las 3 de arriba
                  (contenido que de verdad no existe todavía), Soporte SÍ
                  tiene un canal real — el mismo correo que ya se muestra en
                  la columna de Contacto. Un "próximamente" acá era peor que
                  un link roto: le niega ayuda inmediata a alguien que la
                  está pidiendo. */}
              <li><a href="mailto:contacto@obrapro.cl" className="hover:opacity-70 transition-opacity">Soporte y Ayuda</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[13px] font-bold uppercase tracking-widest mb-6" style={{ color: D.textPri }}>Contacto</h4>
            <ul className="space-y-4 text-[14px]" style={{ color: D.textMut }}>
              <li className="flex items-start gap-3">
                <Mail size={16} className="mt-0.5 shrink-0" />
                <span>contacto@obrapro.cl</span>
              </li>
              <li className="flex items-start gap-3">
                <Phone size={16} className="mt-0.5 shrink-0" />
                <span>+56 9 1234 5678</span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin size={16} className="mt-0.5 shrink-0" />
                <span>Providencia, Santiago,<br/>Región Metropolitana</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-4" style={{ borderColor: D.border }}>
          <div className="text-[13px]" style={{ color: D.textMut }}>
            &copy; {new Date().getFullYear()} ObraPro Chile. Todos los derechos reservados.
          </div>
          <div className="flex gap-6 text-[13px]" style={{ color: D.textMut }}>
            <Link href="/legal/terminos" className="hover:opacity-70 transition-opacity">Términos Legales</Link>
            <Link href="/legal/privacidad" className="hover:opacity-70 transition-opacity">Privacidad</Link>
          </div>
        </div>

      </div>
    </footer>
  )
}
