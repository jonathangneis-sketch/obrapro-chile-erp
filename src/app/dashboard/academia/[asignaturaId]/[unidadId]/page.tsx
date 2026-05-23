"use client";

import React, { useState, useRef, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  ChevronLeft, 
  Send, 
  BookOpen, 
  CheckCircle2, 
  XCircle, 
  Cpu, 
  BrainCircuit,
  FileText,
  Activity
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// ── TYPES & INTERFACES ────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
}

interface PreguntaSimulador {
  id: string;
  pregunta: string;
  opciones: string[];
  respuestaCorrecta: number;
  explicacion: string;
}

// ── DOMAIN DATA (MOCK ACADÉMICO) ──────────────────────────────────────────────
const APUNTES_DISPONIBLES = [
  { id: "doc_1", titulo: "Reglamento RIC N°18", subtitulo: "Memorias Explicativas SEC", páginas: 45 },
  { id: "doc_2", titulo: "Manual RIDDA", subtitulo: "Diseño Sanitario y QMP", páginas: 120 },
  { id: "doc_3", titulo: "Apunte de Sobrecargas", subtitulo: "Protecciones Eléctricas y Disyuntores", páginas: 22 },
];

const PREGUNTAS_BATERIA: PreguntaSimulador[] = [
  {
    id: "q_1",
    pregunta: "Según el Pliego Técnico RIC N°10, ¿cuál es la caída de tensión máxima permitida desde el empalme hasta el punto más desfavorable de la instalación?",
    opciones: ["A) 1.5%", "B) 3.0%", "C) 5.0%", "D) 7.5%"],
    respuestaCorrecta: 2, // 5.0%
    explicacion: "El RIC N°10 estipula que la caída de tensión máxima admisible en instalaciones de consumo no debe superar el 5.0% de la tensión nominal de la red."
  },
  {
    id: "q_2",
    pregunta: "En el diseño de sistemas de agua potable (RIDDA), el concepto de 'Gasto Máximo Probable' asume que todos los artefactos se utilizan simultáneamente.",
    opciones: ["A) Verdadero", "B) Falso"],
    respuestaCorrecta: 1, // Falso
    explicacion: "Falso. El Gasto Máximo Probable (QMP) es un cálculo estadístico que considera que NO todos los artefactos operan al mismo tiempo."
  },
  {
    id: "q_3",
    pregunta: "¿Qué tipo de canalización exige la normativa para circuitos que cruzan áreas de alto flujo peatonal comercial subterráneo?",
    opciones: ["A) Tubería EMT Estándar", "B) Canalización PVC Libre de Halógenos", "C) Bandeja Portaconductores Ranurada", "D) Tubería Galvanizada Rígida (RGS)"],
    respuestaCorrecta: 1, // PVC Libre de Halógenos
    explicacion: "En lugares de reunión de personas, la normativa exige canalizaciones y conductores libres de halógenos y de baja emisión de humos tóxicos."
  }
];

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function CabinaAcademiaPage() {
  const params = useParams();
  const router = useRouter();
  
  // URL Params
  const asignaturaId = params?.asignaturaId as string || "asignatura";
  const unidadId = params?.unidadId as string || "unidad";

  // Chat State
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "sys_1",
      role: "assistant",
      content: "Bienvenido a la Cabina de Aprendizaje. Soy tu Docente Virtual (Groq AI). ¿Qué dudas tienes sobre normativas o cálculos de ingeniería hoy?"
    }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Gamification State
  const [preguntaActiva, setPreguntaActiva] = useState(0);
  const [opcionSeleccionada, setOpcionSeleccionada] = useState<number | null>(null);
  const [estadoEvaluacion, setEstadoEvaluacion] = useState<"pendiente" | "correcto" | "incorrecto">("pendiente");
  const [puntajeAcumulado, setPuntajeAcumulado] = useState(0);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── HANDLERS: IA DOCENTE ───────────────────────────────────────────────────
  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputMessage.trim() || isTyping) return;

    const userMsg: Message = { id: `u_${Date.now()}`, role: "user", content: inputMessage.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInputMessage("");
    setIsTyping(true);

    try {
      // Endpoint to our Groq API Bridge
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messages.concat(userMsg).map(m => ({ role: m.role, content: m.content }))
        })
      });

      if (!response.ok) {
        throw new Error("Error en la respuesta del servidor de IA.");
      }

      const data = await response.json();
      
      const aiMsg: Message = {
        id: `ai_${Date.now()}`,
        role: "assistant",
        content: data.reply || "He procesado tu consulta, pero hubo una irregularidad en el formato de respuesta."
      };
      
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
      const errorMsg: Message = {
        id: `err_${Date.now()}`,
        role: "assistant",
        content: "Estimado usuario, la conexión con el servidor de inferencia ha fallado. Verifica tus credenciales de Groq en el entorno local."
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  // ── HANDLERS: SIMULADOR GAMIFICADO ─────────────────────────────────────────
  const handleEvaluar = (index: number) => {
    if (estadoEvaluacion !== "pendiente") return;
    
    setOpcionSeleccionada(index);
    const pActual = PREGUNTAS_BATERIA[preguntaActiva];
    
    if (index === pActual.respuestaCorrecta) {
      setEstadoEvaluacion("correcto");
      setPuntajeAcumulado(prev => prev + 100);
    } else {
      setEstadoEvaluacion("incorrecto");
    }
  };

  const handleSiguientePregunta = () => {
    if (preguntaActiva < PREGUNTAS_BATERIA.length - 1) {
      setPreguntaActiva(prev => prev + 1);
      setOpcionSeleccionada(null);
      setEstadoEvaluacion("pendiente");
    }
  };

  const precisionGlobal = Math.round((puntajeAcumulado / (PREGUNTAS_BATERIA.length * 100)) * 100) || 0;

  // ── RENDERIZADO PRINCIPAL ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 p-4 md:p-6 pb-20 font-sans">
      
      {/* HEADER HUD */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.back()}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
          >
            <ChevronLeft size={16} /> Central Académica
          </button>
          <div className="space-y-0.5">
            <h1 className="text-xl md:text-2xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tighter flex items-center gap-3">
              <BrainCircuit className="text-blue-500" size={26} />
              Cabina de Aprendizaje
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Módulo: {asignaturaId.toUpperCase()} // Sesión: {unidadId.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl flex items-center gap-2 border border-blue-500/20">
            <Cpu size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest">Motor LPU Conectado</span>
          </div>
        </div>
      </div>

      {/* ── GRID LAYOUT 3 COLUMNAS SCADA ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] min-h-[700px]">
        
        {/* [COL 1] FUENTES DOCUMENTALES */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm flex-1 backdrop-blur-md overflow-y-auto custom-scrollbar">
            <h3 className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2 mb-6">
              <BookOpen size={14} /> Repositorio Bibliográfico
            </h3>
            
            <div className="space-y-3">
              {APUNTES_DISPONIBLES.map(doc => (
                <button 
                  key={doc.id}
                  className="w-full text-left p-4 rounded-2xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-white dark:hover:bg-slate-800 hover:border-blue-500/30 dark:hover:border-blue-500/30 transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <FileText className="text-slate-400 group-hover:text-blue-500 transition-colors mt-0.5 shrink-0" size={18} />
                    <div>
                      <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 leading-tight mb-1">{doc.titulo}</h4>
                      <p className="text-[10px] font-bold text-slate-500 leading-snug">{doc.subtitulo}</p>
                      <p className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-2">{doc.páginas} Páginas. PDF</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            
            <div className="mt-6 p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 text-center">
              <p className="text-[9px] font-bold text-blue-600/80 dark:text-blue-400/80 uppercase tracking-widest leading-relaxed">
                El docente virtual utiliza estos compendios como contexto semántico para auditar sus respuestas.
              </p>
            </div>
          </div>
        </div>

        {/* [COL 2] CHATBOT IA DOCENTE */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] shadow-xl flex-1 flex flex-col overflow-hidden">
            
            <div className="p-4 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/50 backdrop-blur-sm flex justify-between items-center z-10">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                  <Cpu size={16} />
                </div>
                <div>
                  <h3 className="text-[11px] font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest leading-tight">Docente Estructural IA</h3>
                  <p className="text-[9px] font-bold text-blue-500 uppercase tracking-wider">Llama 3 8B LPU Inferencing</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/30 dark:bg-slate-900/20">
              {messages.map(msg => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={msg.id} 
                  className={cn("flex flex-col max-w-[85%]", msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start")}
                >
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5 ml-2 mr-2">
                    {msg.role === "user" ? "Alumno" : "Sistema AI"}
                  </span>
                  <div className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm",
                    msg.role === "user" 
                      ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 rounded-tr-none"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-700 rounded-tl-none"
                  )}>
                    {msg.content}
                  </div>
                </motion.div>
              ))}
              
              {isTyping && (
                <div className="flex items-center gap-3 text-slate-400 mr-auto p-3">
                  <Activity size={16} className="animate-spin text-blue-500" />
                  <span className="text-[10px] font-mono font-black uppercase tracking-widest text-blue-500">Computando en la nube...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800/60 bg-white dark:bg-slate-950/50">
              <form onSubmit={handleSendMessage} className="relative flex items-center">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={e => setInputMessage(e.target.value)}
                  placeholder="Redacta tu consulta sobre normativas o cálculos aquí..."
                  className="w-full bg-slate-100/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl pl-5 pr-14 py-4 text-sm font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500 dark:focus:border-blue-500 transition-colors placeholder:text-slate-400"
                  disabled={isTyping}
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || isTyping}
                  className="absolute right-2 p-2.5 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-xl transition-colors"
                >
                  <Send size={16} />
                </button>
              </form>
            </div>

          </div>
        </div>

        {/* [COL 3] SIMULADOR DE OBRA (GAMIFICACIÓN) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-[2rem] p-6 shadow-xl flex-1 flex flex-col relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 blur-3xl rounded-full -mr-10 -mt-10" />

            <div className="flex justify-between items-center mb-6 relative z-10">
              <h3 className="text-[11px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2">
                <Activity size={14} /> Simulador Gamificado
              </h3>
              
              <div className="text-right">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Precisión Técnica</span>
                <span className="text-sm font-mono font-black text-white">{precisionGlobal}%</span>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center relative z-10">
              <AnimatePresence mode="wait">
                <motion.div 
                  key={preguntaActiva}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      Desafío {preguntaActiva + 1} de {PREGUNTAS_BATERIA.length}
                    </span>
                    <h4 className="text-base font-medium text-white leading-relaxed">
                      {PREGUNTAS_BATERIA[preguntaActiva].pregunta}
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {PREGUNTAS_BATERIA[preguntaActiva].opciones.map((opcion, idx) => {
                      const isSelected = opcionSeleccionada === idx;
                      const isCorrect = idx === PREGUNTAS_BATERIA[preguntaActiva].respuestaCorrecta;
                      const showResult = estadoEvaluacion !== "pendiente";
                      
                      let btnClass = "border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-300";
                      
                      if (showResult) {
                        if (isCorrect) {
                          btnClass = "border-emerald-500/50 bg-emerald-500/10 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)]";
                        } else if (isSelected && !isCorrect) {
                          btnClass = "border-red-500/50 bg-red-500/10 text-red-400";
                        } else {
                          btnClass = "border-slate-800 bg-slate-900/50 text-slate-600 opacity-50";
                        }
                      } else if (isSelected) {
                        btnClass = "border-blue-500 bg-blue-500/20 text-blue-300";
                      }

                      return (
                        <button
                          key={idx}
                          onClick={() => handleEvaluar(idx)}
                          disabled={showResult}
                          className={cn(
                            "w-full text-left p-4 rounded-2xl border transition-all duration-300 flex items-center justify-between group",
                            btnClass
                          )}
                        >
                          <span className="text-sm font-medium">{opcion}</span>
                          {showResult && isCorrect && <CheckCircle2 size={18} className="text-emerald-400" />}
                          {showResult && isSelected && !isCorrect && <XCircle size={18} className="text-red-400" />}
                        </button>
                      );
                    })}
                  </div>

                  {estadoEvaluacion !== "pendiente" && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "p-4 rounded-2xl border",
                        estadoEvaluacion === "correcto" ? "bg-emerald-500/10 border-emerald-500/20" : "bg-red-500/10 border-red-500/20"
                      )}
                    >
                      <p className="text-xs text-slate-300 leading-relaxed">
                        <span className="font-bold text-white mb-1 block">Razón Técnica:</span>
                        {PREGUNTAS_BATERIA[preguntaActiva].explicacion}
                      </p>
                      
                      {preguntaActiva < PREGUNTAS_BATERIA.length - 1 ? (
                        <button 
                          onClick={handleSiguientePregunta}
                          className="mt-4 w-full py-3 bg-white text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-colors"
                        >
                          Siguiente Escenario
                        </button>
                      ) : (
                        <div className="mt-4 p-3 bg-blue-500/20 border border-blue-500/30 rounded-xl text-center">
                          <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">
                            Simulación Completada
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            
          </div>
        </div>

      </div>
    </div>
  );
}
