"use client";

import { useState, useMemo } from "react";
import {
  Search,
  Zap,
  ShieldCheck,
  Library,
  History,
  FileBadge,
  Binary,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, TechnicalGlass, TelemetryCard, HUDFrame } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

// ── Catálogo normativo completo 2026 — ObraPro Chile ──────────────────────────
// Basado en normativaChilena2026.ts — 30+ normativas organizadas por categoría
const NORMAS_REALES = [
  // Estructural
  { id: "nch433",    titulo: "NCh 433:2009 mod.2012 — Diseño Sísmico de Estructuras", desc: "Zonificación sísmica zonas 1–4, espectros de diseño, suelos A–E (NSPT/Vs30). Base del motor estructural NCh433 de ObraPro. Modificación 2012 ajusta suelos E.", cat: "Estructural", year: "2009 mod.2012", status: "Vigente", integrity: 99.9 },
  { id: "nch430",    titulo: "NCh 430:2008 — Hormigón Armado: Requisitos de Diseño", desc: "Diseño HA: resistencia mínima H20–H35, refuerzo mínimo, recubrimientos nominales, estados límite. Compatible ACI 318-14. Nueva versión NCh430:2025 en proceso.", cat: "Estructural", year: "2008", status: "Vigente", integrity: 99.5 },
  { id: "nch1537",   titulo: "NCh 1537:2009 — Cargas Permanentes y Sobrecargas de Uso", desc: "Cargas gravitacionales por tipo de ocupación: vivienda (2.0 kN/m²), oficina (2.5), comercio (4.0), estacionamiento (2.5), industrial (según proceso).", cat: "Estructural", year: "2009", status: "Vigente", integrity: 99.0 },
  { id: "nch2369",   titulo: "NCh 2369:2003 Of.2020 — Diseño Sísmico Industrial", desc: "Estructuras industriales, silos, tanques, equipos y tuberías. Exige modelo dinámico para estructuras irregulares o alturas >20m. Oficializada 2020.", cat: "Estructural", year: "2003 Of.2020", status: "Vigente", integrity: 98.0 },
  { id: "nch2745",   titulo: "NCh 2745:2013 — Aislación Sísmica de Edificios", desc: "Requisitos LRB, HDR, FPS. Análisis tiempo-historia no lineal para edificios aislados >3 pisos. Exige revisión ITO especializada.", cat: "Estructural", year: "2013", status: "Vigente", integrity: 97.5 },
  { id: "nch428",    titulo: "NCh 428 — Diseño Estructural en Madera", desc: "Tensiones admisibles, uniones y deflexiones en madera. Vigente con erratas. INN trabaja en nueva versión; proyectos complejos complementan con AWC NDS.", cat: "Estructural", year: "1978 (vigente)", status: "En Revisión", integrity: 78.0 },
  // Eléctrico
  { id: "ric",       titulo: "RIC SEC vigente 2026 — Reglamento Instalaciones de Corriente", desc: "Conductores BT, protecciones, puestas a tierra, caídas tensión (3%+3%). RIC N°10 parcialmente sustituido por DS 244/2021. Incluye requisitos IRVE.", cat: "Eléctrico", year: "2026", status: "Vigente", integrity: 100 },
  { id: "ds244",     titulo: "DS N°244/2021 MEN — RED BT (Baja Tensión)", desc: "Moderniza instalaciones eléctricas BT. Incorpora NetBilling, fotovoltaica y IRVE (puntos de carga VE). Guías técnicas complementarias SEC 2023 y 2025.", cat: "Eléctrico", year: "2021", status: "Vigente", integrity: 99.5 },
  { id: "ric-pliegos", titulo: "Pliegos Técnicos RIC N°01 al N°19 (SEC Chile)", desc: "Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica. Reemplaza en su totalidad a la derogada norma NCh Elec. 4/2003.", cat: "Eléctrico", year: "2021 (Vigente)", status: "Vigente", integrity: 100 },
  // Sanitario
  { id: "ridaa",     titulo: "RIDAA SISS vigente — Instalaciones Agua y Alcantarillado", desc: "Unidades Hunter (UH), velocidades colectores 0.6–3.0 m/s, pendientes mínimas según diámetro. Actualización continua SISS. Verificar versión vigente en portal SISS.", cat: "Sanitario", year: "2026 (continuo)", status: "Vigente", integrity: 99.2 },
  { id: "nch2485",   titulo: "NCh 2485:2000 — AP Interior: Diseño y Cálculo", desc: "Caudales por artefacto, presiones 10–50 mca, materiales: cobre L, PEX-B, PP-R. Prohibido PVC presión para agua caliente.", cat: "Sanitario", year: "2000", status: "Vigente", integrity: 98.5 },
  { id: "nch1105",   titulo: "NCh 1105:1999 — Alcantarillado Interior", desc: "Cámaras de inspección, sifones (cierre ≥50mm), colectores. Complementa RIDAA para proyectos nuevos y ampliaciones.", cat: "Sanitario", year: "1999", status: "Vigente", integrity: 97.0 },
  { id: "ds50",      titulo: "DS N°50/2002 — Calidad del Agua Potable (act. 2023)", desc: "Parámetros físicos, químicos y microbiológicos. Actualización 2023 ajusta arsénico <0.010 mg/L y nitratos según guías OMS 2022.", cat: "Sanitario", year: "2002 act.2023", status: "Vigente", integrity: 99.0 },
  // Gas
  { id: "ds66",      titulo: "DS N°66:2007 mod.2013 — Instalaciones Interiores Gas", desc: "Dimensionamiento GLP/GN (DS66 Art.17), ventilación recintos, prueba estanqueidad a 1.5× presión. Oficio Circular SEC N°1234/2024 sobre calefones tiro forzado.", cat: "Gas", year: "2007 mod.2013", status: "Vigente", integrity: 99.0 },
  { id: "ds20",      titulo: "DS N°20/1986 — Servicios de Gas de Red (GN)", desc: "Redes distribución GN: presiones operación, protección catódica tuberías enterradas, concesiones distribución.", cat: "Gas", year: "1986 (vigente)", status: "Vigente", integrity: 95.0 },
  // Térmico
  { id: "oguc-termo",titulo: "OGUC Art. 4.1.10 act.2022 — Acondicionamiento Térmico", desc: "U máximos (W/m²K) por zona climática 1–7. RS MINVU 3E/2022 endurece zonas 6-7. Certificado obligatorio para permiso edificación desde 2023.", cat: "Térmico", year: "act.2022", status: "Vigente", integrity: 99.0 },
  { id: "nch853",    titulo: "NCh 853:2007 — Envolvente Térmica de Edificios", desc: "Cálculo de transmitancia U, condensación superficial e intersticial, puentes térmicos. Base del motor térmico de ObraPro.", cat: "Térmico", year: "2007", status: "Vigente", integrity: 98.5 },
  { id: "sncev",     titulo: "SNCEV MINVU 2023 — Calificación Energética de Viviendas", desc: "Sistema obligatorio letras A–G (kWh/m²·año). Obligatorio para subsidios DS49. Desde 2024 exigido por municipios en edificios >300m². Se amplía cobertura 2026.", cat: "Térmico", year: "2023 (oblig.)", status: "Vigente", integrity: 97.0 },
  // Seguridad
  { id: "ds594",     titulo: "DS N°594/2000 MINSAL — Condiciones Sanitarias en Obra", desc: "1 WC × 15 trabajadores, agua potable, iluminación ≥300 lux zonas de trabajo, EPP obligatorio, botiquín MINSAL. DS 28/2022 actualiza límites de ruido (85 dBA).", cat: "Seguridad", year: "2000 (vigente)", status: "Vigente", integrity: 99.5 },
  { id: "ley16744",  titulo: "Ley 16.744:1968 — Accidentes del Trabajo (vigente 2026)", desc: "Afiliación obligatoria a Mutual (ACHS/IST/Mutual CChC). Tasa cotización construcción: 0.9%+1.7% adicional. Ley 21.342/2021 incorpora enfermedades profesionales COVID.", cat: "Seguridad", year: "1968 (mod.2021)", status: "Vigente", integrity: 100 },
  { id: "ds40",      titulo: "DS N°40/1969 MINTRAB — Prevención de Riesgos (mod.2012)", desc: ">10 trabajadores: Depto. Prevención obligatorio. >25 trabajadores: Comité Paritario. RIOHS actualizado y entregado al ingreso. Resolución Ex. N°156/2021.", cat: "Seguridad", year: "1969 mod.2012", status: "Vigente", integrity: 98.5 },
  { id: "ds76",      titulo: "DS N°76/2007 MINTRAB — Contratistas y Subcontratistas", desc: "Mandante verifica Programa Prevención antes de inicio. Responsabilidad solidaria en accidentes. >50 trabajadores: Sistema de Gestión unificado.", cat: "Seguridad", year: "2007", status: "Vigente", integrity: 99.0 },
  // Urbanismo
  { id: "oguc",      titulo: "OGUC D.S. N°47/1992 mod.2024 — Urbanismo y Construcción", desc: "CUS, CUT, rasantes (70°/1m desde deslinde), dotación estacionamientos, DOM. DS 19/2023 Ley Devex: densificación equilibrada. DS 56/2024: evacuación edificios.", cat: "Urbanismo", year: "1992 mod.2024", status: "Vigente", integrity: 98.0 },
  { id: "lguc",      titulo: "LGUC (DFL-458/1975) — Ley General Urbanismo y Construcción", desc: "Permisos, recepciones, sanciones. Roles: arquitecto patrocinante, revisor independiente, ITO. Ley 21.450/2022 (Devex) densificación. Ley 21.442:2022 Copropiedad.", cat: "Urbanismo", year: "1975 (mod.2022)", status: "Vigente", integrity: 99.0 },
  // Contratos
  { id: "ley19886",  titulo: "Ley 19.886 mod.2021 — Compras Públicas", desc: "LP obligatorio >1.000 UTM (~$65.9M CLP, Feb 2026). Umbral LL: 100–1000 UTM. Trato directo ≤100 UTM. DS 250/2004 vigente. Portal: mercadopublico.cl.", cat: "Contratos", year: "2003 mod.2021", status: "Vigente", integrity: 100 },
  // Incendio
  { id: "oguc-inc",  titulo: "OGUC Cap. 4.3 / DS N°18/2009 — Seguridad contra Incendio", desc: "RF60/RF90/RF120 según destino y altura. Distancias evacuación, anchuras escaleras, rociadores. DS 56/2024 actualiza presurización y escaleras en altura.", cat: "Incendio", year: "2009 mod.2024", status: "Vigente", integrity: 98.5 },
  // Ambiental
  { id: "ley19300",  titulo: "Ley 19.300 — SEIA (Sistema Evaluación Impacto Ambiental)", desc: "EIA/DIA para proyectos >5000m² en zona saturada, >60 ha, o en áreas protegidas. Plazos: DIA 60 días, EIA 120 días. Ley 21.455/2022 Cambio Climático.", cat: "Ambiental", year: "1994 mod.2010", status: "Vigente", integrity: 98.0 },
  // Presupuesto
  { id: "nch1156",   titulo: "NCh 1156:1999 — Presupuesto de Obras: Estructura NCh", desc: "5 capítulos NCh 1156: Obras Previas, Obra Gruesa, Terminaciones, Instalaciones, Obras Complementarias. Base del módulo APU y Presupuesto Maestro de ObraPro.", cat: "Presupuesto", year: "1999", status: "Vigente", integrity: 100 },
  { id: "nch353",    titulo: "NCh 353:1972 — Cubicaciones de Obras: Reglas de Medición", desc: "Criterios de medición y mermas: tierra 20–45%, madera 5–10%, áridos 5–15%. Base factores merma en motores APU de ObraPro.", cat: "Presupuesto", year: "1972 (vigente)", status: "Vigente", integrity: 97.5 },
  // Suelos
  { id: "nch3171",   titulo: "NCh 3171:2010 — Geotecnia: Exploración y Muestreo", desc: "Calicatas, sondajes SPT, frecuencia ≥1 sondaje × 500m². Complementar con NCh433 para clasificación de suelos sísmicos (NSPT/Vs30).", cat: "Suelos", year: "2010", status: "Vigente", integrity: 98.0 },
  // Accesibilidad
  { id: "ley20422",  titulo: "Ley 20.422:2010 — Igualdad e Inclusión Social", desc: "Accesibilidad universal en edificios públicos y proyectos con financiamiento estatal. Rampa ≤8%, ancho ≥90cm, rotación 150×150cm, señalética Braille. OGUC Art. 4.1.7.", cat: "Accesibilidad", year: "2010", status: "Vigente", integrity: 99.0 },
];

export default function NormativasPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("Todas");

  const categories = ["Todas", "Estructural", "Eléctrico", "Sanitario", "Gas", "Térmico", "Seguridad", "Urbanismo", "Contratos", "Incendio", "Ambiental", "Presupuesto", "Suelos", "Accesibilidad"];

  const filteredNorms = useMemo(() => {
    return NORMAS_REALES.filter(norm => 
      (activeCategory === "Todas" || norm.cat === activeCategory) &&
      (norm.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || norm.desc.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [activeCategory, searchQuery]);

  return (
    <div className="space-y-10 pb-20">
      
      {/*
        HUD CORREGIDO 07-ago-2026 — las cuatro tarjetas mostraban valores
        inventados, escritos como literales en el JSX:
          "5.2k Folios"          → no existe ningún índice de folios
          "Local - Rev Q1 2025"  → no hay proceso de sincronización
          "Latencia RAG 42.5 ms" → el motor RAG está declarado NO implementado
                                    en su propio código (lib/ai/rag-engine.ts)
          "Integridad Legal: Verificada" → nadie verifica nada
        Se reemplazan por el único dato que sí es cierto y verificable: la
        cantidad de normas del catálogo, contada del propio array.
      */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TelemetryCard
          label="Normas en catálogo"
          value={`${NORMAS_REALES.length}`}
          icon={Library}
          color="navy"
        />
        <TelemetryCard
          label="Vigentes"
          value={`${NORMAS_REALES.filter((n) => n.status === "Vigente").length}`}
          icon={ShieldCheck}
          color="navy"
        />
        <TelemetryCard
          label="En revisión"
          value={`${NORMAS_REALES.filter((n) => n.status !== "Vigente").length}`}
          icon={History}
          color="navy"
        />
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
        <div>
           <h1 className="text-3xl font-black text-[var(--text-primary)] uppercase tracking-tighter">Normativa Técnica</h1>
           <p className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-[0.4em] mt-1">Códigos y normas de la construcción chilena</p>
        </div>
        <div className="relative group w-full md:w-[500px]">
           <Search className="absolute left-8 top-1/2 -translate-y-1/2 text-[var(--text-muted)] group-focus-within:text-engineering-red transition-colors z-10" size={20} />
           <input 
             type="text"
             placeholder="BUSCAR PARÁMETROS RIC, RIDDA, OGUC..."
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2.5rem] py-6 pl-20 pr-10 text-[11px] font-black text-engineering-navy focus:border-engineering-red/40 outline-none transition-all w-full uppercase tracking-[0.2em] placeholder:text-[var(--text-primary)] relative z-10 shadow-sm"
           />
           <div className="absolute right-6 top-1/2 -translate-y-1/2 px-4 py-1 bg-[var(--bg-base)] rounded-full border border-[var(--border-subtle)] text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest z-10">
              Consulta Global
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Technical Archive Grid */}
        <div className="lg:col-span-12 space-y-10">
          <TechnicalGlass className="p-4 bg-[var(--bg-surface)] border-[var(--border-subtle)] shadow-sm">
            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-10 py-5 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.3em] transition-all whitespace-nowrap border",
                    activeCategory === cat 
                      ? "bg-engineering-navy text-[var(--text-primary)] border-engineering-navy shadow-lg" 
                      : "bg-transparent text-[var(--text-muted)] border-transparent hover:bg-[var(--bg-base)]"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </TechnicalGlass>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredNorms.map((norm, idx) => (
                <motion.div
                  key={norm.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                   <EngineeringCard 
                     title={norm.titulo} 
                     subtitle={`${norm.cat} // ED. ${norm.year}`} 
                     variant="navy"
                     status={norm.status.toUpperCase()}
                   >
                      <div className="space-y-8">
                         <div className="relative p-8 bg-[var(--bg-base)] rounded-[2rem] border border-[var(--border-subtle)] group overflow-hidden shadow-inner">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-20 transition-opacity">
                               <FileBadge size={40} className="text-engineering-navy" />
                            </div>
                            <p className="text-[12px] text-[var(--text-secondary)] font-bold leading-relaxed uppercase tracking-tight min-h-[50px] relative z-10">
                               {norm.desc}
                            </p>
                         </div>
                         
                         <div className="grid grid-cols-2 gap-6">
                            {/*
                              CORREGIDO 07-ago-2026 — este bloque decía
                              "Puntaje Integridad" y "Nivel Auditoría:
                              Certificado". El literal "Certificado" se
                              mostraba idéntico para las 31 normas, incluidas
                              las que el propio catálogo marca "En Revisión":
                              nadie certifica ni audita nada aquí.
                              El campo `integrity` es en realidad un indicador
                              editorial de qué tan vigente/confiable es la
                              ficha, no una medición. Se renombra para que diga
                              lo que es, y el estado pasa a mostrar el `status`
                              real de la norma en vez de un sello fijo.
                            */}
                            <HUDFrame title="Confianza de la ficha">
                               <div className="flex items-center gap-3 py-2">
                                  <Binary size={16} className="text-engineering-navy" />
                                  <span className="text-[16px] font-black text-engineering-navy tracking-tighter">{norm.integrity}%</span>
                                </div>
                            </HUDFrame>
                            <HUDFrame title="Estado de la norma">
                               <div className="flex items-center gap-3 py-2">
                                  <ShieldCheck size={16} className={norm.status === "Vigente" ? "text-green-600" : "text-amber-600"} />
                                  <span className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{norm.status}</span>
                               </div>
                            </HUDFrame>
                         </div>

                      </div>
                   </EngineeringCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

      </div>
    </div>
  );
}
