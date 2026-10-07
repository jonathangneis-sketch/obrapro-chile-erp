"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, CheckCircle2, Loader2 } from "lucide-react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

const formSchema = z.object({
  email: z.string().email({ message: "Ingresa un email corporativo válido." }),
  company: z.string().min(2, { message: "El nombre de la empresa es muy corto." }),
})

type FormData = z.infer<typeof formSchema>

interface DemoModalProps {
  isOpen: boolean
  onClose: () => void
  initialEmail?: string
}

export function DemoModal({ isOpen, onClose, initialEmail = "" }: DemoModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: initialEmail, company: "" }
  })

  useEffect(() => {
    if (initialEmail) {
      setValue("email", initialEmail)
    }
  }, [initialEmail, setValue])

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true)
    // Simulating API call
    await new Promise((resolve) => setTimeout(resolve, 1000))
    console.log("Lead captured:", data)
    // Analytics event
    if (typeof window !== "undefined" && (window as any).dataLayer) {
      ;(window as any).dataLayer.push({
        event: "demo_requested",
        company: data.company,
      })
    }
    setIsSubmitting(false)
    setIsSuccess(true)
    setTimeout(() => {
      onClose()
      setIsSuccess(false)
    }, 3000)
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              onClick={onClose}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X className="h-5 w-5" />
            </button>

            {!isSuccess ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    Solicita una Demo VIP
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Déjanos tus datos y un especialista en construcción pesada se pondrá en contacto contigo en menos de 24 horas.
                  </p>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-medium text-slate-900 dark:text-white">
                      Email Corporativo
                    </label>
                    <input
                      {...register("email")}
                      type="email"
                      id="email"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-white/50"
                      placeholder="nombre@empresa.com"
                    />
                    {errors.email && (
                      <p className="text-xs text-red-500">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="company" className="text-sm font-medium text-slate-900 dark:text-white">
                      Empresa
                    </label>
                    <input
                      {...register("company")}
                      type="text"
                      id="company"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-white/50"
                      placeholder="Constructora ABC"
                    />
                    {errors.company && (
                      <p className="text-xs text-red-500">{errors.company.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex w-full items-center justify-center rounded-lg bg-white text-black px-4 py-2.5 text-sm font-bold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-2 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:opacity-90"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      "Solicitar Demo"
                    )}
                  </button>

                  <p className="text-[11px] text-slate-500 text-center mt-4">
                    Tus datos se usan solo para contactarte. Ver <a href="/legal/privacidad" className="underline hover:text-slate-300">Política de Privacidad</a>.
                  </p>
                </form>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center space-y-4 py-8 text-center"
              >
                <div className="rounded-full bg-green-100 p-3 dark:bg-green-900/30">
                  <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                    ¡Solicitud recibida!
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Nos pondremás en contacto contigo pronto.
                  </p>
                </div>
              </motion.div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
