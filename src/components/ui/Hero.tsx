"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Play } from "lucide-react"
import { DemoModal } from "./DemoModal"
import Image from "next/image"

export function Hero() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false)

  return (
    <section className="relative overflow-hidden bg-slate-50 pt-24 pb-32 dark:bg-slate-950">
      {/* Background Glows */}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 opacity-20 dark:opacity-40">
        <div className="h-[600px] w-[800px] rounded-full bg-blue-500 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl"
        >
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
            ObraPro — ERP para <span className="text-blue-600 dark:text-blue-500">construcción pesada.</span>
          </h1>
          <p className="mt-6 text-lg leading-8 text-slate-600 dark:text-slate-400">
            Centraliza presupuestos, programación y pagos para <strong className="text-slate-900 dark:text-slate-200">reducir desviaciones y acelerar cierres financieros.</strong> La plataforma diseñada para conectar el campo con la oficina.
          </p>
          <div className="mt-10 flex items-center justify-center gap-x-6">
            <button
              onClick={() => setIsDemoModalOpen(true)}
              className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all"
            >
              Solicitar demo
            </button>
            <button className="group flex items-center text-sm font-semibold leading-6 text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white/50 dark:border-slate-700 dark:bg-slate-800/50 mr-3 group-hover:border-blue-600 dark:group-hover:border-blue-400 transition-colors">
                <Play className="h-4 w-4 fill-current" />
              </span>
              Ver demo en 60s
            </button>
          </div>
        </motion.div>

        {/* Dashboard Mockup */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-16 sm:mt-24 lg:mt-32 relative mx-auto max-w-5xl"
        >
          <div className="rounded-xl bg-white/5 p-2 ring-1 ring-inset ring-slate-900/10 dark:ring-white/10 lg:rounded-2xl lg:p-4 backdrop-blur-sm shadow-2xl">
            <div className="overflow-hidden rounded-lg bg-slate-900 ring-1 ring-white/10 shadow-lg border border-slate-200/50 dark:border-slate-800">
              <div className="relative aspect-[16/9] w-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                {/* Fallback mockup UI while image loads or if not present */}
                <div className="absolute inset-0 flex flex-col">
                  {/* Top bar mockup */}
                  <div className="h-12 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center px-4 space-x-2">
                    <div className="flex space-x-1.5">
                      <div className="w-3 h-3 rounded-full bg-red-400" />
                      <div className="w-3 h-3 rounded-full bg-amber-400" />
                      <div className="w-3 h-3 rounded-full bg-green-400" />
                    </div>
                  </div>
                  {/* Dashboard Content Mockup */}
                  <div className="flex-1 flex p-4 gap-4">
                    <div className="w-48 bg-slate-200 dark:bg-slate-800 rounded-lg hidden sm:block" />
                    <div className="flex-1 space-y-4">
                      <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                      <div className="flex-1 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                    </div>
                  </div>
                </div>
                {/* Real Image */}
                <Image
                  src="/assets/landing/dashboard-preview@2x.avif"
                  alt="ObraPro Dashboard Preview"
                  fill
                  className="object-cover relative z-10 opacity-0 transition-opacity duration-500"
                  onLoadingComplete={(img) => img.classList.remove('opacity-0')}
                  priority
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <DemoModal isOpen={isDemoModalOpen} onClose={() => setIsDemoModalOpen(false)} />
    </section>
  )
}
