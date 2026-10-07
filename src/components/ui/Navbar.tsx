"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import Image from "next/image"
import { Menu, X, ChevronDown, Package, ShieldCheck, Factory, BookOpen, MessageSquare } from "lucide-react"

const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  textPri: "var(--text-primary)",
  textMut: "var(--text-muted)",
  accent: "var(--accent)",
}

const MODULES = [
  { name: "Estudios y Presupuestos", desc: "APUs precisos y cubicaciones.", icon: <Package size={16} /> },
  { name: "Control de Terreno", desc: "Avance y desviaciones en tiempo real.", icon: <Factory size={16} /> },
  { name: "Finanzas y EDP", desc: "Estados de Pago automatizados.", icon: <ShieldCheck size={16} /> },
]

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [modulesOpen, setModulesOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 border-b ${
          scrolled ? "bg-black/80 backdrop-blur-md py-4" : "bg-transparent border-transparent py-6"
        }`}
        style={{ borderColor: scrolled ? D.border : "transparent" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 group">
              <div className="relative w-10 h-10 overflow-hidden rounded-md transition-transform group-hover:scale-105" style={{ mixBlendMode: 'screen' }}>
                <Image src="/assets/landing/obrapro_logo.jpg" alt="ObraPro Logo" fill className="object-cover" />
              </div>
              <span className="font-bold text-xl tracking-tight hidden sm:block" style={{ color: D.textPri }}>ObraPro</span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-8">
              <Link href="/" className="text-[14px] font-medium transition-colors hover:text-white" style={{ color: D.textMut }}>Inicio</Link>
              
              {/* Dropdown Módulos */}
              <div 
                className="relative"
                onMouseEnter={() => setModulesOpen(true)}
                onMouseLeave={() => setModulesOpen(false)}
              >
                <button className="flex items-center gap-1 text-[14px] font-medium transition-colors hover:text-white h-10" style={{ color: D.textMut }}>
                  Módulos <ChevronDown size={14} className={`transition-transform duration-200 ${modulesOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {modulesOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      transition={{ duration: 0.2 }}
                      className="absolute top-full left-1/2 -translate-x-1/2 w-[min(340px,calc(100vw-16px))] rounded-xl border p-2 shadow-2xl"
                      style={{ background: D.surface, borderColor: D.border }}
                    >
                      {MODULES.map((mod, i) => (
                        <Link key={i} href="#architecture" className="flex items-start gap-3 p-3 rounded-lg hover:bg-white/5 transition-colors">
                          <div className="mt-0.5 rounded flex items-center justify-center p-2" style={{ background: "color-mix(in srgb, var(--accent) 15%, transparent)", color: D.accent }}>
                            {mod.icon}
                          </div>
                          <div>
                            <div className="text-[14px] font-semibold mb-0.5" style={{ color: D.textPri }}>{mod.name}</div>
                            <div className="text-[12px]" style={{ color: D.textMut }}>{mod.desc}</div>
                          </div>
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link href="#pricing" className="text-[14px] font-medium transition-colors hover:text-white" style={{ color: D.textMut }}>Precios</Link>
              <Link href="#integrations" className="text-[14px] font-medium transition-colors hover:text-white" style={{ color: D.textMut }}>Integraciones</Link>
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-4">
              <Link href="/login" className="hidden lg:block text-[14px] font-medium transition-colors hover:text-white" style={{ color: D.textMut }}>
                Iniciar Sesión
              </Link>
              <button 
                onClick={() => window.dispatchEvent(new Event('openDemoModal'))}
                className="hidden md:inline-flex px-4 py-2 text-[14px] font-bold rounded-full transition-opacity hover:opacity-90"
                style={{ background: D.textPri, color: D.bg }}
              >
                Solicitar Demo
              </button>
              
              <button 
                className="md:hidden p-2 -mr-2"
                onClick={() => setMobileMenuOpen(true)}
                style={{ color: D.textPri }}
              >
                <Menu size={24} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[60] bg-black border-l"
            style={{ borderColor: D.border }}
          >
            <div className="flex items-center justify-between p-6 border-b" style={{ borderColor: D.border }}>
              <span className="font-bold text-xl tracking-tight" style={{ color: D.textPri }}>ObraPro</span>
              <button onClick={() => setMobileMenuOpen(false)} style={{ color: D.textPri }}>
                <X size={24} />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-6">
              <Link href="/" className="text-xl font-medium" style={{ color: D.textPri }}>Inicio</Link>
              <div>
                <span className="text-sm uppercase tracking-wider mb-4 block" style={{ color: D.textMut }}>Módulos</span>
                <div className="flex flex-col gap-4 pl-4 border-l" style={{ borderColor: D.border }}>
                  {MODULES.map((m, i) => (
                    <Link key={i} href="#architecture" className="text-[16px]" style={{ color: D.textPri }}>{m.name}</Link>
                  ))}
                </div>
              </div>
              <Link href="#pricing" className="text-xl font-medium" style={{ color: D.textPri }}>Precios</Link>
              <Link href="/login" className="text-xl font-medium" style={{ color: D.textPri }}>Iniciar Sesión</Link>
              
              <button 
                onClick={() => { setMobileMenuOpen(false); window.dispatchEvent(new Event('openDemoModal')); }}
                className="w-full mt-4 py-4 text-[16px] font-bold rounded-xl"
                style={{ background: D.textPri, color: D.bg }}
              >
                Solicitar Demo VIP
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
