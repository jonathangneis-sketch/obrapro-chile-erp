import Image from "next/image"

export function SocialProof() {
  return (
    <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
          CONFIANZA DE LAS MEJORES CONSTRUCTORAS Y CONTRATISTAS
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-x-12 gap-y-8 sm:gap-x-20">
          {/* Logo 1 */}
          <div className="flex h-12 w-32 items-center justify-center grayscale opacity-60 transition hover:grayscale-0 hover:opacity-100 dark:opacity-40 dark:hover:opacity-100 relative">
            <Image
              src="/assets/landing/logo-client-1.svg"
              alt="Cliente 1"
              fill
              className="object-contain"
            />
          </div>
          {/* Logo 2 */}
          <div className="flex h-12 w-32 items-center justify-center grayscale opacity-60 transition hover:grayscale-0 hover:opacity-100 dark:opacity-40 dark:hover:opacity-100 relative">
            <Image
              src="/assets/landing/logo-client-2.svg"
              alt="Cliente 2"
              fill
              className="object-contain"
            />
          </div>
          {/* Logo 3 */}
          <div className="flex h-12 w-32 items-center justify-center grayscale opacity-60 transition hover:grayscale-0 hover:opacity-100 dark:opacity-40 dark:hover:opacity-100 relative">
            <div className="text-xl font-bold text-slate-800 dark:text-slate-200">Construmax</div>
          </div>
        </div>

        {/* Highlighted Testimonial */}
        <div className="mt-16 mx-auto max-w-2xl text-center">
          <figure>
            <blockquote className="text-lg font-medium leading-8 text-slate-900 dark:text-slate-100 sm:text-xl sm:leading-9">
              <p>
                "Desde que implementamos ObraPro, redujimos nuestras desviaciones presupuestarias en un 18% durante el primer semestre y hemos acelerado los cierres de mes a la mitad del tiempo habitual."
              </p>
            </blockquote>
            <figcaption className="mt-6 flex items-center justify-center gap-x-4">
              <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-sm font-medium text-slate-600 dark:text-slate-300">
                CR
              </div>
              <div className="text-sm leading-6">
                <div className="font-semibold text-slate-900 dark:text-white">Carlos Romero</div>
                <div className="text-slate-600 dark:text-slate-400">Gerente de Finanzas, Construmax</div>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
