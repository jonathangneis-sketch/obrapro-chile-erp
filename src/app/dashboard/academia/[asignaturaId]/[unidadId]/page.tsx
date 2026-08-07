"use client";
import { toast } from "sonner";

import React, { useState, useRef, useEffect, useMemo } from "react";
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
  Activity,
  Loader2,
  Gamepad2,
  Sparkles,
  Target,
  Layers,
  HelpCircle,
  Award,
  Check,
  RotateCcw,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import InfoTooltip from "@/components/ui/InfoTooltip";
import DocumentRepository from "@/components/academia/DocumentRepository";
import { MALLA_OBRAPRO } from "@/lib/data/mallaObraPro";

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

interface VerdaderoFalsoPregunta {
  id: string;
  enunciado: string;
  respuestaCorrecta: boolean;
  explicacion: string;
}

interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  explanation: string;
}

// ── DYNAMIC QUESTIONS GENERATOR (SEC, RIDDA, NCh & THEA CHILE) ──────────────────
function getQuestionsForSubject(
  codigo: string,
  nombre: string,
): PreguntaSimulador[] {
  const normName = (nombre || "").toLowerCase();
  const normCodigo = (codigo || "").toUpperCase();

  if (normCodigo === "CCCM05" || normName.includes("suelo")) {
    return [
      {
        id: "q_suelos_1",
        pregunta:
          "Se ha realizado un análisis granulométrico y límites de Casagrande para un suelo de fundación. El laboratorio reporta un Límite Líquido (LL) de 45% y un Índice de Plasticidad (IP) de 25%. Según la norma chilena NCh1508 y el sistema SUCS, ¿cuál es la clasificación y decisión constructiva correcta?",
        opciones: [
          "A) Suelo MH (Limo de alta plasticidad). Se debe densificar con rodillo neumático sin reemplazo.",
          "B) Suelo CL (Arcilla de baja a mediana plasticidad). Es un suelo cohesivo de compresibilidad media; si la cota de fundación está sujeta a humedad variable, se debe evaluar el potencial de expansión o reemplazar con estabilizado granular.",
          "C) Suelo GP (Grava mal graduada). Excelente capacidad portante, apto para fundar directamente sin precauciones.",
          "D) Suelo CH (Arcilla de alta plasticidad). Requiere obligatoriamente fundaciones sobre pilotes de fuste liso.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "El Límite Líquido es menor a 50%, lo que descarta la alta plasticidad (H). Con un IP de 25% (> 7) y ubicándose por encima de la Línea A en la carta de plasticidad (NCh1508/SUCS), se clasifica como CL (Arcilla arcillosa inorgánica). Al ser un suelo cohesivo, su comportamiento depende fuertemente de la humedad, por lo que es propenso a cambios volumétricos medianos y asentamientos a largo plazo.",
      },
      {
        id: "q_suelos_2",
        pregunta:
          "Durante la fiscalización técnica (ITO) de la compactación de un terraplén de suelo fino para una base vial, el laboratorio reporta una humedad de terreno del 18%. La humedad óptima determinada en el ensayo Proctor Modificado (NCh1533) es de 12%. ¿Qué acción correctiva y decisión técnica debe tomar usted?",
        opciones: [
          "A) Aprobar la partida, ya que el agua extra facilita la lubricación de las partículas bajo cargas vibratorias.",
          "B) Rechazar el tramo. Ordenar la escarificación del material, dejar secar expuesto al sol/viento para reducir la humedad hasta el rango óptimo (12% ± 2%) y proceder a re-compactar antes del control de densidad.",
          "C) Instruir al contratista a añadir un 5% de arcilla expandida para absorber la humedad sobrante en terreno.",
          "D) Aumentar el número de pasadas del rodillo liso estático a 20 pasadas para forzar la salida del agua.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "Compactar un suelo con una humedad significativamente superior a la óptima (+6%) satura los poros y genera presiones intersticiales que impiden el acomodo de las partículas sólidas, provocando inestabilidad y deformaciones. Según la NCh1533, para alcanzar la Densidad Máxima Seca (D.M.S.) requerida, el suelo debe estar dentro de la tolerancia de la humedad óptima.",
      },
      {
        id: "q_suelos_3",
        pregunta:
          "En un proyecto vial se realiza el ensayo de Relación de Soporte de California (CBR). El laboratorio entrega un valor de CBR de 5% a la densidad máxima de diseño. ¿Para qué capa del pavimento es técnicamente aceptable este material?",
        opciones: [
          "A) Como material de Base Granular principal.",
          "B) Es inadmisible para cualquier capa del camino debido a su baja resistencia.",
          "C) Apto para Subrasante o Cuerpo de Terraplén, pero requiere una capa de Subbase y Base de mayor calidad encima debido a su baja capacidad de soporte.",
          "D) Es apto para ser colocado directamente debajo de la carpeta de rodado de hormigón.",
        ],
        respuestaCorrecta: 2,
        explicacion:
          "Un CBR del 5% representa un suelo de capacidad portante muy baja (típico de suelos arcillosos o limosos de subrasantes pobres). Las especificaciones técnicas chilenas del MOP exigen valores mínimos de CBR del 80% para Bases Granulares y 30% para Subbases. Por ende, este suelo solo sirve como subrasante de apoyo.",
      },
    ];
  }

  if (normCodigo === "CCCD04" || normName.includes("eléctr")) {
    return [
      {
        id: "q_elec_1",
        pregunta:
          "Se proyecta un circuito de alumbrado residencial con una corriente de diseño calculada de 13.5 A. Usted especifica un disyuntor termomagnético de 16 A y conductor de 2.5 mm² tipo EVA canalizado en tubería embutida, con una ampacidad nominal de 18 A. ¿Cumple esta especificación con la Regla de Oro establecida en el Pliego Técnico RIC N° 03?",
        opciones: [
          "A) No cumple, porque el disyuntor de 16 A es muy pequeño para una corriente de diseño de 13.5 A.",
          "B) Sí cumple, ya que se satisface la relación fundamental: Idiseño (13.5 A) <= Idisyuntor (16 A) <= Iconductor (18 A).",
          "C) No cumple, porque la norma RIC N° 03 prohíbe el uso de protectores de 16 A en circuitos de alumbrado doméstico.",
          "D) Sí cumple, pero requiere cambiar el conductor por uno de 1.5 mm² para abaratar costos.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "De acuerdo con el Pliego Técnico RIC N° 03 (Sección de Protecciones), la capacidad nominal del termomagnético (In) debe ser mayor o igual a la corriente de diseño del circuito (Ib) para evitar disparos falsos, y menor o igual a la corriente admisible del cable (Iz) para asegurar que el conductor esté protegido ante sobrecargas continuas.",
      },
      {
        id: "q_elec_2",
        pregunta:
          "Al efectuar el cálculo de caída de tensión para el alimentador principal que conecta el empalme exterior con el Tablero General de una vivienda, el cálculo arroja una caída de tensión de 3.8%. ¿Es admisible este valor bajo el Pliego Técnico RIC N° 10?",
        opciones: [
          "A) Sí, el límite máximo permitido para la caída de tensión en cualquier punto es del 5%.",
          "B) No, la caída de tensión máxima permitida en el alimentador principal es de 3.0%, para que la suma total con los subcircuitos no exceda el 5.0%.",
          "C) Sí, siempre que los subcircuitos tengan una caída de tensión menor al 1%.",
          "D) No, la normativa exige que la caída de tensión en alimentadores sea exactamente de 1.5%.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "El Pliego Técnico RIC N° 10 establece de forma explícita que la caída de tensión en alimentadores y subalimentadores no debe exceder el 3.0% de la tensión nominal. Para los circuitos finales de distribución, el límite es del 2.0%, sumando un máximo total consolidado de 5.0% desde el empalme hasta el extremo de la instalación.",
      },
    ];
  }

  if (
    normCodigo === "CCCI04" ||
    normName.includes("sanitar") ||
    normName.includes("hidrául")
  ) {
    return [
      {
        id: "q_sani_1",
        pregunta:
          "Se proyecta el trazado de alcantarillado domiciliario exterior para conectar una edificación con el colector público. El plano indica una pendiente del 1.8% en un tramo de tubería de PVC de 110 mm. Según el RIDDA chileno, ¿cuál es la decisión correcta?",
        opciones: [
          "A) Aprobar el plano, ya que 1.8% está dentro del rango general obligatorio sin restricciones.",
          "B) Rechazar el plano. La pendiente mínima obligatoria según el RIDDA es del 3.0% para tuberías exteriores de alcantarillado, a menos que existan restricciones topográficas justificadas técnicamente para bajar hasta un 1.0% o 2.0% garantizando velocidad de autolimpieza.",
          "C) Rechazar el plano e instruir subir la pendiente al 20%, que es la mínima de diseño.",
          "D) Aprobar el plano, ya que la pendiente estándar en Chile es de 1.0% para PVC doméstico.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "El reglamento RIDDA estipula que las pendientes de los colectores de alcantarillado deben situarse idealmente entre el 3% y el 15%. Bajar de esta pendiente (por ejemplo, a 1.8%) se considera una excepción de diseño por restricciones físicas del terreno y exige justificar que la velocidad mínima del flujo sea mayor a 0.6 m/s para arrastrar sólidos.",
      },
    ];
  }

  if (
    normCodigo.includes("THEA") ||
    normName.includes("aprendizaje") ||
    normName.includes("herramientas") ||
    normName.includes("thea")
  ) {
    return [
      {
        id: "q_thea_1",
        pregunta:
          "¿Qué técnica de estudio activa se enfoca en formular preguntas antes de leer, leer activamente, recitar y revisar el material?",
        opciones: [
          "A) Método SQ3R (SQRRR)",
          "B) Lectura pasiva veloz",
          "C) Subrayado lineal completo",
          "D) Copiar textualmente el libro",
        ],
        respuestaCorrecta: 0,
        explicacion:
          "El método SQ3R (Survey, Question, Read, Recite, Review) es una técnica de comprensión lectora activa que mejora la retención y entendimiento de textos técnicos complejos.",
      },
      {
        id: "q_thea_2",
        pregunta:
          "Al planificar el estudio semanal en ingeniería, ¿cómo se define la técnica Pomodoro para mantener la concentración y evitar la fatiga mental?",
        opciones: [
          "A) Estudiar 5 horas seguidas sin interrupción.",
          "B) Trabajar en bloques de 25 minutos de enfoque absoluto seguidos de 5 minutos de descanso.",
          "C) Memorizar fórmulas repitiéndolas en voz alta durante la noche.",
          "D) Alternar el estudio con redes sociales de forma aleatoria.",
        ],
        respuestaCorrecta: 1,
        explicacion:
          "La técnica Pomodoro mejora la agilidad mental al fraccionar el trabajo en intervalos de enfoque de 25 minutos ('pomodoros'), separados por pausas de descanso que ayudan a asimilar los conceptos.",
      },
      {
        id: "q_thea_3",
        pregunta:
          "Según el modelo de estilos de aprendizaje de Kolb, un estudiante que aprende mejor mediante la experimentación activa y la conceptualización abstracta (diseñando soluciones y probándolas) posee un estilo predominantemente:",
        opciones: [
          "A) Divergente",
          "B) Asimilador",
          "C) Convergente",
          "D) Acomodador",
        ],
        respuestaCorrecta: 2,
        explicacion:
          "Los estudiantes convergentes son muy buenos para la aplicación práctica de ideas y la resolución de problemas técnicos específicos, combinando la teoría y la acción.",
      },
    ];
  }

  return [
    {
      id: "q_def_1",
      pregunta:
        "Durante la planificación temporal de una obra mediante el método del Camino Crítico (CPM), ¿qué significa que una actividad tenga una Holgura Total igual a cero?",
      opciones: [
        "A) Que la actividad se puede postergar sin afectar el término de la obra.",
        "B) Que la actividad es crítica; cualquier retraso en su inicio o duración postergará directamente la fecha de finalización del proyecto completo.",
        "C) Que la actividad no consume recursos financieros ni materiales.",
        "D) Que el costo unitario de la partida está mal calculado en el presupuesto base.",
      ],
      respuestaCorrecta: 1,
      explicacion:
        "La Holgura Total mide cuánto puede retrasarse una tarea sin atrasar el proyecto. Si la holgura es cero, significa que la actividad forma parte de la Ruta Crítica. Su control es prioritario para el Ingeniero Administrador u Oficina Técnica.",
    },
    {
      id: "q_def_2",
      pregunta:
        "De acuerdo a la Ley General de Urbanismo y Construcciones (LGUC) y la OGUC en Chile, ¿qué profesional en obra es el responsable directo de velar por el cumplimiento de las normas de construcción y especificaciones del proyecto en representación del mandante?",
      opciones: [
        "A) El Constructor Civil residente de obra.",
        "B) El Inspector Técnico de Obra (ITO), debidamente inscrito en el Registro del Minvu.",
        "C) El Prevencionista de Riesgos de la empresa constructora.",
        "D) El Director de Obras Municipales (DOM) del sector.",
      ],
      respuestaCorrecta: 1,
      explicacion:
        "El Inspector Técnico de Obra (ITO) es la persona natural o jurídica encargada de fiscalizar en terreno que la obra se ejecute conforme a las normas técnicas vigentes, las especificaciones técnicas del proyecto de arquitectura y de especialidades aprobadas por el calculista y proyectistas.",
    },
  ];
}

function getTrueFalseStatements(
  codigo: string,
  nombre: string,
): VerdaderoFalsoPregunta[] {
  const normName = (nombre || "").toLowerCase();
  const normCodigo = (codigo || "").toUpperCase();

  if (normCodigo === "CCCM05" || normName.includes("suelo")) {
    return [
      {
        id: "tf_suelos_1",
        enunciado:
          "Según la norma chilena NCh1508 y el sistema SUCS, un suelo con LL = 45% e IP = 25% se clasifica como Limo de alta plasticidad (MH).",
        respuestaCorrecta: false,
        explicacion:
          "Falso. Al tener un LL menor a 50%, corresponde a baja/mediana plasticidad (L). Y al situarse por encima de la Línea A en la carta de plasticidad, clasifica como CL (Arcilla de baja a mediana plasticidad).",
      },
      {
        id: "tf_suelos_2",
        enunciado:
          "El ensayo Proctor Modificado (NCh1533) tiene por objetivo determinar la densidad máxima seca y la humedad óptima del suelo para compactación.",
        respuestaCorrecta: true,
        explicacion:
          "Verdadero. Este ensayo define la curva de compactación del suelo en laboratorio, estableciendo el estándar técnico de densidad a cumplir en terreno.",
      },
      {
        id: "tf_suelos_3",
        enunciado:
          "Un suelo con CBR (Relación de Soporte de California) de 5% es óptimo para usarse como Base Granular principal en pavimentos de alto tráfico.",
        respuestaCorrecta: false,
        explicacion:
          "Falso. Un CBR de 5% es muy bajo (característico de subrasantes pobres). Las especificaciones del MOP exigen al menos 80% de CBR para Bases Granulares.",
      },
    ];
  }

  if (normCodigo === "CCCD04" || normName.includes("eléctr")) {
    return [
      {
        id: "tf_elec_1",
        enunciado:
          "El Pliego Técnico RIC N° 03 establece que la corriente de diseño de un circuito (Ib) debe ser menor o igual a la nominal de la protección (In), y esta a su vez menor o igual a la corriente admisible del conductor (Iz).",
        respuestaCorrecta: true,
        explicacion:
          "Verdadero. Esta relación (Ib <= In <= Iz) protege al conductor contra sobrecargas continuas sin generar disparos intempestivos.",
      },
      {
        id: "tf_elec_2",
        enunciado:
          "De acuerdo al Pliego Técnico RIC N° 10, la caída de tensión máxima permitida en el alimentador principal es del 5.0%.",
        respuestaCorrecta: false,
        explicacion:
          "Falso. La caída de tensión en el alimentador principal no debe exceder el 3.0%, dejando un 2.0% para los subcircuitos, sumando un máximo total de 5.0%.",
      },
    ];
  }

  if (
    normCodigo === "CCCI04" ||
    normName.includes("sanitar") ||
    normName.includes("hidrául")
  ) {
    return [
      {
        id: "tf_sani_1",
        enunciado:
          "Según el RIDDA, la pendiente mínima recomendada para alcantarillado doméstico exterior de 110mm es del 3.0%, salvo justificación técnica de velocidades de autolimpieza mayores a 0.6 m/s.",
        respuestaCorrecta: true,
        explicacion:
          "Verdadero. La norma exige garantizar velocidad de autolimpieza para arrastrar los sólidos y evitar sedimentaciones u obstrucciones.",
      },
    ];
  }

  if (
    normCodigo.includes("THEA") ||
    normName.includes("aprendizaje") ||
    normName.includes("herramientas") ||
    normName.includes("thea")
  ) {
    return [
      {
        id: "tf_thea_1",
        enunciado:
          "El método de comprensión SQ3R consiste en cinco etapas: Inspeccionar, Preguntar, Leer, Recitar y Revisar.",
        respuestaCorrecta: true,
        explicacion:
          "Verdadero. El método SQ3R (Survey, Question, Read, Recite, Review) es una de las técnicas más reconocidas para el estudio activo y estructurado.",
      },
      {
        id: "tf_thea_2",
        enunciado:
          "La técnica Pomodoro promueve el estudio continuo e ininterrumpido durante bloques mínimos de 4 a 5 horas para optimizar el rendimiento cognitivo.",
        respuestaCorrecta: false,
        explicacion:
          "Falso. La técnica Pomodoro divide el tiempo de estudio en bloques de 25 minutos de enfoque total, alternados con descansos cortos de 5 minutos.",
      },
      {
        id: "tf_thea_3",
        enunciado:
          "Según el modelo de Kolb, un estudiante convergente prefiere la aplicación práctica de ideas y la resolución de problemas técnicos específicos.",
        respuestaCorrecta: true,
        explicacion:
          "Verdadero. Los convergentes combinan la conceptualización abstracta con la experimentación activa.",
      },
    ];
  }

  return [
    {
      id: "tf_def_1",
      enunciado:
        "Una holgura total igual a cero en una actividad programada por el método del Camino Crítico (CPM) significa que puede retrasarse sin afectar la fecha final de la obra.",
      respuestaCorrecta: false,
      explicacion:
        "Falso. Una holgura de cero significa que es una actividad crítica. Cualquier retraso afectará de inmediato la fecha de entrega del proyecto.",
    },
    {
      id: "tf_def_2",
      enunciado:
        "El Inspector Técnico de Obra (ITO) es contratado por el constructor civil para defender los intereses de la empresa constructora ante fiscalizaciones.",
      respuestaCorrecta: false,
      explicacion:
        "Falso. La ITO actúa en representación directa del mandante para fiscalizar que el proyecto se ejecute de acuerdo con los planos, especificaciones y normas vigentes.",
    },
  ];
}

function getFlashcardsForSubject(
  codigo: string,
  nombre: string,
  questions: PreguntaSimulador[],
): FlashcardItem[] {
  return questions.map((q, idx) => ({
    id: `fc_${q.id}`,
    front: q.pregunta,
    back: q.opciones[q.respuestaCorrecta],
    explanation: q.explicacion,
  }));
}

// ── DOMAIN DATA (MOCK ACADÉMICO) ──────────────────────────────────────────────
const APUNTES_DISPONIBLES = [
  {
    id: "doc_1",
    titulo: "Reglamento RIC N°18",
    subtitulo: "Memorias Explicativas SEC",
    páginas: 45,
  },
  {
    id: "doc_2",
    titulo: "Manual RIDDA",
    subtitulo: "Diseño Sanitario y QMP",
    páginas: 120,
  },
  {
    id: "doc_3",
    titulo: "Apunte de Sobrecargas",
    subtitulo: "Protecciones Eléctricas y Disyuntores",
    páginas: 22,
  },
];

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function CabinaAcademiaPage() {
  const params = useParams();
  const router = useRouter();

  // URL Params
  const asignaturaId = (params?.asignaturaId as string) || "asignatura";
  const unidadId = (params?.unidadId as string) || "unidad";

  const asignatura = useMemo(() => {
    return MALLA_OBRAPRO.find((a) => a.codigo === asignaturaId);
  }, [asignaturaId]);

  const nombreAsignatura = useMemo(() => {
    return asignatura ? asignatura.nombre : asignaturaId;
  }, [asignatura, asignaturaId]);

  // Dynamic Questions Batery based on subject
  const preguntasBateria = useMemo(() => {
    return getQuestionsForSubject(asignaturaId, nombreAsignatura);
  }, [asignaturaId, nombreAsignatura]);

  const trueFalseBateria = useMemo(() => {
    return getTrueFalseStatements(asignaturaId, nombreAsignatura);
  }, [asignaturaId, nombreAsignatura]);

  const flashcardsBateria = useMemo(() => {
    return getFlashcardsForSubject(
      asignaturaId,
      nombreAsignatura,
      preguntasBateria,
    );
  }, [asignaturaId, nombreAsignatura, preguntasBateria]);

  // Chat State
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "sys_1",
      role: "system",
      content: `Bienvenido a la Cabina de Aprendizaje para **${nombreAsignatura}**. Soy tu Docente Virtual. ¿Qué dudas tienes sobre las normativas, guías o cálculos técnicos de esta materia hoy?`,
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── MULTI-MODE DIDACTIC STATE ──
  const [didacticMode, setDidacticMode] = useState<
    "quiz" | "flashcard" | "game"
  >("quiz");

  // Mode 1: Quiz (Desafíos)
  const [preguntaActiva, setPreguntaActiva] = useState(0);
  const [opcionSeleccionada, setOpcionSeleccionada] = useState<number | null>(
    null,
  );
  const [estadoEvaluacion, setEstadoEvaluacion] = useState<
    "pendiente" | "correcto" | "incorrecto"
  >("pendiente");
  const [puntajeAcumulado, setPuntajeAcumulado] = useState(0);

  // Mode 2: Flashcards
  const [activeFlashcardIdx, setActiveFlashcardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredFlashcards, setMasteredFlashcards] = useState<string[]>([]);

  // Mode 3: Juego Verdadero o Falso (Juicio Técnico)
  const [activeTfIdx, setActiveTfIdx] = useState(0);
  const [tfScore, setTfScore] = useState(0);
  const [tfSelectedAns, setTfSelectedAns] = useState<boolean | null>(null);
  const [tfEvaluated, setTfEvaluated] = useState(false);
  const [tfFinished, setTfFinished] = useState(false);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── HANDLERS: IA DOCENTE ───────────────────────────────────────────────────
  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputMessage.trim() || isTyping) return;

    const userMsg: Message = {
      id: `u_${Date.now()}`,
      role: "user",
      content: inputMessage.trim(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsTyping(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messages
            .concat(userMsg)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!response.ok) {
        throw new Error("Error en la respuesta del servidor de IA.");
      }

      const data = await response.json();

      const aiMsg: Message = {
        id: `ai_${Date.now()}`,
        role: "assistant",
        content:
          data.reply ||
          "He procesado tu consulta, pero hubo una irregularidad en el formato de respuesta.",
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
      toast.error("Ocurrió un error en la operación.");
      const errorMsg: Message = {
        id: `err_${Date.now()}`,
        role: "assistant",
        content: `Estimado alumno de ${nombreAsignatura}, como tu tutor de apoyo te recomiendo repasar el material técnico de la asignatura. ¿Tienes alguna pregunta puntual sobre las unidades?`,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  // ── HANDLERS: SIMULADOR GAMIFICADO (QUIZ) ──────────────────────────────────
  const handleEvaluar = (index: number) => {
    if (estadoEvaluacion !== "pendiente" || preguntasBateria.length === 0)
      return;

    setOpcionSeleccionada(index);
    const pActual = preguntasBateria[preguntaActiva];

    if (index === pActual.respuestaCorrecta) {
      setEstadoEvaluacion("correcto");
      setPuntajeAcumulado((prev) => prev + 100);
    } else {
      setEstadoEvaluacion("incorrecto");
    }
  };

  const handleSiguientePregunta = () => {
    if (preguntaActiva < preguntasBateria.length - 1) {
      setPreguntaActiva((prev) => prev + 1);
      setOpcionSeleccionada(null);
      setEstadoEvaluacion("pendiente");
    }
  };

  const precisionGlobal = useMemo(() => {
    if (preguntasBateria.length === 0) return 0;
    return (
      Math.round((puntajeAcumulado / (preguntasBateria.length * 100)) * 100) ||
      0
    );
  }, [puntajeAcumulado, preguntasBateria]);

  // ── HANDLERS: FLASHCARDS ───────────────────────────────────────────────────
  const handleNextFlashcard = (mastered: boolean) => {
    const currentFc = flashcardsBateria[activeFlashcardIdx];
    if (mastered && currentFc) {
      setMasteredFlashcards((prev) => {
        if (prev.includes(currentFc.id)) return prev;
        return [...prev, currentFc.id];
      });
    }

    setIsFlipped(false);
    setTimeout(() => {
      if (activeFlashcardIdx < flashcardsBateria.length - 1) {
        setActiveFlashcardIdx((prev) => prev + 1);
      } else {
        // Loop back or end state
      }
    }, 150);
  };

  const handleResetFlashcards = () => {
    setActiveFlashcardIdx(0);
    setMasteredFlashcards([]);
    setIsFlipped(false);
  };

  // ── HANDLERS: VERDADERO O FALSO ────────────────────────────────────────────
  const handleTfSelect = (ans: boolean) => {
    if (tfEvaluated) return;
    setTfSelectedAns(ans);
    setTfEvaluated(true);

    const statement = trueFalseBateria[activeTfIdx];
    if (ans === statement.respuestaCorrecta) {
      setTfScore((prev) => prev + 100);
    }
  };

  const handleTfNext = () => {
    if (activeTfIdx < trueFalseBateria.length - 1) {
      setActiveTfIdx((prev) => prev + 1);
      setTfSelectedAns(null);
      setTfEvaluated(false);
    } else {
      setTfFinished(true);
    }
  };

  const handleResetTf = () => {
    setActiveTfIdx(0);
    setTfScore(0);
    setTfSelectedAns(null);
    setTfEvaluated(false);
    setTfFinished(false);
  };

  // ── RENDERIZADO PRINCIPAL ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--bg-base)] transition-colors duration-300 p-4 md:p-6 pb-20 font-sans">
      {/* HEADER HUD */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-blue-400 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
          >
            <ChevronLeft size={16} /> Central Académica
          </button>
          <div className="space-y-0.5">
            <h1 className="text-xl md:text-2xl font-black text-[var(--text-primary)] uppercase tracking-tighter flex items-center gap-3">
              <BrainCircuit className="text-[var(--primary)]" size={26} />
              Cabina de Aprendizaje
            </h1>
            <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Materia: {nombreAsignatura.toUpperCase()} (
              {asignaturaId.toUpperCase()}) // Unidad: {unidadId.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl flex items-center gap-2 border border-blue-500/20">
            <Cpu size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest">
              Motor LPU Conectado
            </span>
          </div>
          <InfoTooltip
            title="Cabina de Aprendizaje"
            normativa="RIC, RIDDA y NCh (Reglamentación Chilena)"
            description="Módulo interactivo diseñado para la capacitación y preparación en normativas técnicas chilenas. Integra asistencia de un Docente IA especializado y un Gimnasio de Didáctica Activa con múltiples modos."
            steps={[
              "1. Consulta el Repositorio Bibliográfico en el panel izquierdo para revisar textos de referencia.",
              "2. Formula tus dudas técnicas al Docente Estructural IA en la sección central.",
              "3. Selecciona tu método didáctico (Quiz, Tarjetas de Memoria o Juicio Técnico) en el panel derecho.",
              "4. Resuelve de forma interactiva para acumular puntos y mejorar tu retención de conceptos clave.",
            ]}
          />
        </div>
      </div>

      {/* ── GRID LAYOUT 3 COLUMNAS SCADA ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] min-h-[700px]">
        {/* [COL 1] FUENTES DOCUMENTALES */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-[var(--bg-surface)] /40 border border-[var(--border-default)] rounded-[2rem] p-6 shadow-sm flex-1 backdrop-blur-md overflow-y-auto custom-scrollbar">
            <h3 className="text-[11px] font-black text-[var(--text-secondary)] uppercase tracking-widest flex items-center gap-2 mb-6">
              <BookOpen size={14} /> Repositorio Bibliográfico
            </h3>

            <div className="space-y-3">
              {APUNTES_DISPONIBLES.map((doc) => (
                <button
                  key={doc.id}
                  className="w-full text-left p-4 rounded-2xl border border-[var(--border-subtle)] /60 bg-[var(--bg-base)]/50 /30 hover:bg-[var(--bg-surface)] dark:hover:bg-[var(--bg-base)] hover:border-blue-500/30 dark:hover:border-blue-500/30 transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <FileText
                      className="text-[var(--text-muted)] group-hover:text-blue-500 transition-colors mt-0.5 shrink-0"
                      size={18}
                    />
                    <div>
                      <h4 className="text-xs font-black text-[var(--text-primary)] leading-tight mb-1">
                        {doc.titulo}
                      </h4>
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] leading-snug">
                        {doc.subtitulo}
                      </p>
                      <p className="text-[9px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-wider mt-2">
                        {doc.páginas} Páginas. PDF
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-6 p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 text-center">
              <p className="text-[9px] font-bold text-blue-600/80 dark:text-blue-400/80 uppercase tracking-widest leading-relaxed">
                El docente virtual utiliza estos compendios como contexto
                semántico para auditar sus respuestas.
              </p>
            </div>
          </div>

          <DocumentRepository asignaturaId={asignaturaId} unidadId={unidadId} />
        </div>

        {/* [COL 2] CHATBOT IA DOCENTE */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[2rem] shadow-xl flex-1 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-[var(--border-subtle)] /60 bg-[var(--bg-base)]/50 /50 backdrop-blur-sm flex justify-between items-center z-10">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-[var(--text-primary)] shadow-lg shadow-blue-500/30">
                  <Cpu size={16} />
                </div>
                <div>
                  <h3 className="text-[11px] font-black text-[var(--text-primary)] uppercase tracking-widest leading-tight">
                    Docente Estructural IA
                  </h3>
                  <p className="text-[9px] font-bold text-[var(--primary)] uppercase tracking-wider">
                    Llama 3 8B LPU Inferencing
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-[var(--bg-base)]/30 /20">
              {messages.map((msg) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={msg.id}
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    msg.role === "user"
                      ? "ml-auto items-end"
                      : "mr-auto items-start",
                  )}
                >
                  <span className="text-[9px] font-black uppercase tracking-widest text-[var(--text-muted)] mb-1.5 ml-2 mr-2">
                    {msg.role === "user" ? "Alumno" : "Sistema AI"}
                  </span>
                  <div
                    className={cn(
                      "p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm",
                      msg.role === "user"
                        ? "bg-[var(--bg-base)]  text-[var(--text-primary)]  rounded-tr-none"
                        : "bg-[var(--bg-surface)]  text-[var(--text-primary)]  border border-[var(--border-subtle)]  rounded-tl-none",
                    )}
                  >
                    {msg.content}
                  </div>
                </motion.div>
              ))}

              {isTyping && (
                <div className="flex items-center gap-3 text-[var(--text-muted)] mr-auto p-3">
                  <Activity
                    size={16}
                    className="animate-spin text-[var(--primary)]"
                  />
                  <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[var(--primary)]">
                    Computando en la nube...
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 border-t border-[var(--border-subtle)] /60 bg-[var(--bg-surface)] /50">
              <form
                onSubmit={handleSendMessage}
                className="relative flex items-center"
              >
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Redacta tu consulta sobre normativas o cálculos aquí..."
                  className="w-full bg-[var(--bg-base)]/60 border border-[var(--border-default)] rounded-2xl pl-5 pr-14 py-4 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[var(--border-focus)] dark:focus:border-blue-500 transition-colors placeholder:text-[var(--text-muted)]"
                  disabled={isTyping}
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || isTyping}
                  className="absolute right-2 p-2.5 bg-blue-500 hover:bg-blue-600 disabled:bg-[var(--bg-surface)] dark:disabled:bg-[var(--bg-base)] text-[var(--text-primary)] rounded-xl transition-colors"
                >
                  <Send size={16} />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* [COL 3] GIMNASIO DE DIDÁCTICA ACTIVA (EX-SIMULADOR) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[2rem] p-6 shadow-xl flex-1 flex flex-col relative overflow-hidden text-[var(--text-primary)]">
            <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 blur-3xl rounded-full -mr-10 -mt-10" />

            {/* SECCIÓN TITULAR */}
            <div className="flex justify-between items-center mb-4 relative z-10">
              <div className="space-y-0.5">
                <h3 className="text-[11px] font-black text-[var(--primary)] dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                  <Gamepad2 size={14} /> Didáctica e Interacción
                </h3>
                <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                  Aprende jugando con diversos formatos
                </p>
              </div>
              <Sparkles
                size={16}
                className="text-[var(--primary)] animate-pulse"
              />
            </div>

            {/* CONTROL DE PESTAÑAS / FORMATOS DIDÁCTICOS */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--bg-base)] rounded-xl mb-5 relative z-10 border border-[var(--border-default)]/55 /80">
              <button
                onClick={() => setDidacticMode("quiz")}
                className={cn(
                  "py-2 px-1 text-[9px] font-black uppercase tracking-widest rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all",
                  didacticMode === "quiz"
                    ? "bg-[var(--bg-surface)]  text-blue-600 dark:text-blue-400 shadow-sm border border-[var(--border-default)]/50 /60"
                    : "text-[var(--text-muted)]  hover:text-[var(--text-secondary)] dark:hover:text-slate-350",
                )}
              >
                <Target size={12} />
                <span>Desafíos</span>
              </button>
              <button
                onClick={() => setDidacticMode("flashcard")}
                className={cn(
                  "py-2 px-1 text-[9px] font-black uppercase tracking-widest rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all",
                  didacticMode === "flashcard"
                    ? "bg-[var(--bg-surface)]  text-blue-600 dark:text-blue-400 shadow-sm border border-[var(--border-default)]/50 /60"
                    : "text-[var(--text-muted)]  hover:text-[var(--text-secondary)] dark:hover:text-slate-350",
                )}
              >
                <Layers size={12} />
                <span>Tarjetas</span>
              </button>
              <button
                onClick={() => setDidacticMode("game")}
                className={cn(
                  "py-2 px-1 text-[9px] font-black uppercase tracking-widest rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all",
                  didacticMode === "game"
                    ? "bg-[var(--bg-surface)]  text-blue-600 dark:text-blue-400 shadow-sm border border-[var(--border-default)]/50 /60"
                    : "text-[var(--text-muted)]  hover:text-[var(--text-secondary)] dark:hover:text-slate-350",
                )}
              >
                <Gamepad2 size={12} />
                <span>Juego V/F</span>
              </button>
            </div>

            {/* CONTENEDOR PRINCIPAL DIDÁCTICO */}
            <div className="flex-1 flex flex-col justify-center relative z-10">
              {/* VISTA 1: QUIZ (DESAFÍOS TÉCNICOS) */}
              {didacticMode === "quiz" && (
                <div className="flex-1 flex flex-col justify-between">
                  {preguntasBateria.length === 0 ? (
                    <div className="text-center space-y-4 opacity-50 py-10 my-auto">
                      <Cpu
                        className="mx-auto text-[var(--primary)] animate-pulse"
                        size={32}
                      />
                      <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wider font-bold">
                        Generando Batería de Ensayos...
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={preguntaActiva}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-4 flex-1 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                            <span>
                              Desafío {preguntaActiva + 1} de{" "}
                              {preguntasBateria.length}
                            </span>
                            <span className="font-mono text-[var(--primary)]">
                              Efectividad: {precisionGlobal}%
                            </span>
                          </div>
                          <h4 className="text-sm font-semibold text-[var(--text-primary)] leading-relaxed">
                            {preguntasBateria[preguntaActiva].pregunta}
                          </h4>
                        </div>

                        <div className="space-y-2.5 my-4">
                          {preguntasBateria[preguntaActiva].opciones.map(
                            (opcion, idx) => {
                              const isSelected = opcionSeleccionada === idx;
                              const isCorrect =
                                idx ===
                                preguntasBateria[preguntaActiva]
                                  .respuestaCorrecta;
                              const showResult =
                                estadoEvaluacion !== "pendiente";

                              let btnClass =
                                "border-[var(--border-default)]  bg-[var(--bg-base)] hover:bg-[var(--bg-base)] /40 dark:hover:bg-[var(--bg-base)] text-[var(--text-primary)] ";

                              if (showResult) {
                                if (isCorrect) {
                                  btnClass =
                                    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold";
                                } else if (isSelected && !isCorrect) {
                                  btnClass =
                                    "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400";
                                } else {
                                  btnClass =
                                    "border-[var(--border-subtle)]  bg-[var(--bg-base)]/50 /20 text-[var(--text-muted)]  opacity-60";
                                }
                              } else if (isSelected) {
                                btnClass =
                                  "border-[var(--border-focus)] bg-blue-500/10 text-blue-700 dark:text-blue-400 font-bold";
                              }

                              return (
                                <button
                                  key={idx}
                                  onClick={() => handleEvaluar(idx)}
                                  disabled={showResult}
                                  className={cn(
                                    "w-full text-left p-3.5 rounded-2xl border transition-all duration-300 flex items-center justify-between group text-xs",
                                    btnClass,
                                  )}
                                >
                                  <span className="pr-2">{opcion}</span>
                                  {showResult && isCorrect && (
                                    <CheckCircle2
                                      size={16}
                                      className="text-emerald-500 shrink-0"
                                    />
                                  )}
                                  {showResult && isSelected && !isCorrect && (
                                    <XCircle
                                      size={16}
                                      className="text-red-500 shrink-0"
                                    />
                                  )}
                                </button>
                              );
                            },
                          )}
                        </div>

                        {estadoEvaluacion !== "pendiente" ? (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              "p-3.5 rounded-2xl border text-[11px] leading-relaxed mb-2 max-h-[140px] overflow-y-auto custom-scrollbar",
                              estadoEvaluacion === "correcto"
                                ? "bg-emerald-500/5 border-emerald-500/10 text-emerald-800 dark:text-emerald-400"
                                : "bg-red-500/5 border-red-500/10 text-red-800 dark:text-red-400",
                            )}
                          >
                            <span className="font-black uppercase tracking-wider block mb-1">
                              Fundamento Normativo:
                            </span>
                            {preguntasBateria[preguntaActiva].explicacion}

                            {preguntaActiva < preguntasBateria.length - 1 ? (
                              <button
                                onClick={handleSiguientePregunta}
                                className="mt-3 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-[var(--text-primary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors shadow-sm"
                              >
                                Siguiente Escenario
                              </button>
                            ) : (
                              <div className="mt-3 p-2 bg-blue-500/10 border border-blue-500/20 rounded-xl text-center">
                                <p className="text-[9px] font-black text-blue-650 dark:text-blue-400 uppercase tracking-widest">
                                  Simulación Completada
                                </p>
                              </div>
                            )}
                          </motion.div>
                        ) : (
                          <div className="h-[52px]" />
                        )}
                      </motion.div>
                    </AnimatePresence>
                  )}
                </div>
              )}

              {/* VISTA 2: FLASHCARDS (TARJETAS DE MEMORIA DIRECTAS) */}
              {didacticMode === "flashcard" && (
                <div className="flex-1 flex flex-col justify-between h-full">
                  {flashcardsBateria.length === 0 ? (
                    <div className="text-center opacity-50 py-10 my-auto">
                      <Cpu
                        className="mx-auto text-[var(--primary)] animate-pulse"
                        size={32}
                      />
                      <p className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-bold">
                        Generando Tarjetas...
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 flex-1 flex flex-col justify-between">
                      {/* CARD AREA */}
                      <div className="flex justify-between items-center text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                        <span>Revisión Activa</span>
                        <span className="font-mono text-emerald-500">
                          Completadas: {masteredFlashcards.length} /{" "}
                          {flashcardsBateria.length}
                        </span>
                      </div>

                      {/* 3D FLIPPING CARD */}
                      <div
                        className="w-full h-56 cursor-pointer select-none"
                        style={{ perspective: "1000px" }}
                        onClick={() => setIsFlipped(!isFlipped)}
                      >
                        <div
                          className="relative w-full h-full duration-500"
                          style={{
                            transformStyle: "preserve-3d",
                            transform: isFlipped
                              ? "rotateY(180deg)"
                              : "rotateY(0deg)",
                            transition: "transform 0.5s",
                          }}
                        >
                          {/* CARA FRONTAL: PREGUNTA */}
                          <div
                            className="absolute inset-0 w-full h-full rounded-3xl border border-[var(--border-default)] bg-slate-55 p-6 flex flex-col justify-between shadow-inner"
                            style={{ backfaceVisibility: "hidden" }}
                          >
                            <div className="flex justify-between items-center text-[8px] text-[var(--text-muted)] font-black uppercase tracking-widest">
                              <span>
                                Tarjeta {activeFlashcardIdx + 1} de{" "}
                                {flashcardsBateria.length}
                              </span>
                              <HelpCircle
                                size={14}
                                className="text-[var(--primary)]"
                              />
                            </div>
                            <div className="flex-1 flex items-center justify-center text-center">
                              <p className="text-xs font-semibold text-[var(--text-primary)] leading-relaxed px-2">
                                {flashcardsBateria[activeFlashcardIdx].front}
                              </p>
                            </div>
                            <div className="text-center text-[9px] font-black text-[var(--primary)] uppercase tracking-widest animate-pulse">
                              Hacer Clic para Revelar
                            </div>
                          </div>

                          {/* CARA DORSAL: RESPUESTA & EXPLICACIÓN */}
                          <div
                            className="absolute inset-0 w-full h-full rounded-3xl border border-blue-500/20 bg-blue-50/50 p-6 flex flex-col justify-between shadow-md"
                            style={{
                              backfaceVisibility: "hidden",
                              transform: "rotateY(180deg)",
                            }}
                          >
                            <div className="flex justify-between items-center text-[8px] text-blue-600 dark:text-blue-400 font-black uppercase tracking-widest">
                              <span>Respuesta Correcta</span>
                              <Award
                                size={14}
                                className="text-[var(--primary)] animate-bounce"
                              />
                            </div>
                            <div className="flex-1 flex flex-col justify-center text-center space-y-2 overflow-y-auto max-h-[120px] custom-scrollbar my-2">
                              <p className="text-xs font-black text-blue-600 dark:text-blue-400 leading-tight">
                                {flashcardsBateria[activeFlashcardIdx].back}
                              </p>
                              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed font-medium">
                                {
                                  flashcardsBateria[activeFlashcardIdx]
                                    .explanation
                                }
                              </p>
                            </div>
                            <div className="text-center text-[9px] font-semibold text-[var(--text-muted)] uppercase tracking-widest">
                              Clic para volver a la pregunta
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* ACCIONES DE MEMORIA */}
                      <div className="flex gap-2">
                        {!isFlipped ? (
                          <button
                            onClick={() => setIsFlipped(true)}
                            className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-[var(--text-primary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors shadow-sm"
                          >
                            Ver Respuesta
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => handleNextFlashcard(false)}
                              className="flex-1 py-3 bg-slate-105 hover:bg-[var(--bg-surface)] dark:hover:bg-[var(--bg-base)] border border-[var(--border-default)] text-[var(--text-secondary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors"
                            >
                              Repasar Luego
                            </button>
                            <button
                              onClick={() => handleNextFlashcard(true)}
                              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-[var(--text-primary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors shadow-sm flex items-center justify-center gap-1"
                            >
                              <Check size={12} /> ¡Lo Dominé!
                            </button>
                          </>
                        )}
                      </div>

                      {/* BOTÓN RESTAURAR AL TERMINAR BATERÍA */}
                      {activeFlashcardIdx === flashcardsBateria.length - 1 &&
                        isFlipped && (
                          <button
                            onClick={handleResetFlashcards}
                            className="w-full py-2 bg-[var(--bg-base)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-blue-500 rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                          >
                            <RotateCcw size={12} /> Reiniciar Tarjetas
                          </button>
                        )}
                    </div>
                  )}
                </div>
              )}

              {/* VISTA 3: JUEGO VERDADERO O FALSO (JUICIO TÉCNICO) */}
              {didacticMode === "game" && (
                <div className="flex-1 flex flex-col justify-between">
                  {trueFalseBateria.length === 0 ? (
                    <div className="text-center opacity-50 py-10 my-auto">
                      <Cpu
                        className="mx-auto text-[var(--primary)] animate-pulse"
                        size={32}
                      />
                      <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wider font-bold">
                        Iniciando Juego de Juicio...
                      </p>
                    </div>
                  ) : tfFinished ? (
                    /* PANTALLA FINAL DEL JUEGO */
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="text-center space-y-4 py-8"
                    >
                      <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center text-[var(--primary)] mx-auto border border-blue-500/20">
                        <Award size={32} className="animate-bounce" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-black uppercase tracking-widest text-[var(--text-primary)]">
                          ¡Juicio Técnico Terminado!
                        </h4>
                        <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-widest font-bold">
                          Puntaje Final Acumulado
                        </p>
                        <p className="text-3xl font-mono font-black text-[var(--primary)]">
                          {tfScore} pts
                        </p>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] px-4">
                        Has evaluado todos los enunciados normativos chilenos de
                        esta unidad. ¡Continúa practicando para perfeccionar tus
                        respuestas!
                      </p>
                      <button
                        onClick={handleResetTf}
                        className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-[var(--text-primary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors shadow-md"
                      >
                        Jugar de Nuevo
                      </button>
                    </motion.div>
                  ) : (
                    /* PREGUNTA EN CURSO */
                    <div className="space-y-4 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                          <span>
                            Juicio Técnico {activeTfIdx + 1} de{" "}
                            {trueFalseBateria.length}
                          </span>
                          <span className="font-mono text-[var(--primary)]">
                            Puntaje: {tfScore} pts
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-[var(--text-primary)] leading-relaxed">
                          {trueFalseBateria[activeTfIdx].enunciado}
                        </h4>
                      </div>

                      {/* BOTONES INTERACTIVOS DE DECISIÓN V O F */}
                      <div className="grid grid-cols-2 gap-3 my-4">
                        <button
                          onClick={() => handleTfSelect(true)}
                          disabled={tfEvaluated}
                          className={cn(
                            "py-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1 text-xs font-black uppercase tracking-widest",
                            tfEvaluated
                              ? trueFalseBateria[activeTfIdx]
                                  .respuestaCorrecta === true
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                                : tfSelectedAns === true
                                  ? "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
                                  : "bg-[var(--bg-base)]/50 /20 border-[var(--border-subtle)]  text-slate-350  opacity-40"
                              : "bg-[var(--bg-base)] hover:bg-emerald-500/5 border-[var(--border-default)]  dark:hover:bg-[var(--bg-base)] text-[var(--text-primary)]  hover:border-emerald-500/30 hover:text-emerald-500",
                          )}
                        >
                          <Check size={16} />
                          <span>Verdadero</span>
                        </button>

                        <button
                          onClick={() => handleTfSelect(false)}
                          disabled={tfEvaluated}
                          className={cn(
                            "py-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1 text-xs font-black uppercase tracking-widest",
                            tfEvaluated
                              ? trueFalseBateria[activeTfIdx]
                                  .respuestaCorrecta === false
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                                : tfSelectedAns === false
                                  ? "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
                                  : "bg-[var(--bg-base)]/50 /20 border-[var(--border-subtle)]  text-slate-350  opacity-40"
                              : "bg-[var(--bg-base)] hover:bg-red-500/5 border-[var(--border-default)]  dark:hover:bg-[var(--bg-base)] text-[var(--text-primary)]  hover:border-red-500/30 hover:text-red-500",
                          )}
                        >
                          <X size={16} />
                          <span>Falso</span>
                        </button>
                      </div>

                      {/* RESPUESTA FEEDBACK DETALLADO */}
                      {tfEvaluated ? (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn(
                            "p-3.5 rounded-2xl border text-[11px] leading-relaxed max-h-[140px] overflow-y-auto custom-scrollbar",
                            tfSelectedAns ===
                              trueFalseBateria[activeTfIdx].respuestaCorrecta
                              ? "bg-emerald-500/5 border-emerald-500/10 text-emerald-800 dark:text-emerald-400"
                              : "bg-red-500/5 border-red-500/10 text-red-800 dark:text-red-400",
                          )}
                        >
                          <span className="font-black uppercase tracking-wider block mb-1">
                            {tfSelectedAns ===
                            trueFalseBateria[activeTfIdx].respuestaCorrecta
                              ? "¡Correcto!"
                              : "¡Ups, Incorrecto!"}
                          </span>
                          <p>{trueFalseBateria[activeTfIdx].explicacion}</p>

                          <button
                            onClick={handleTfNext}
                            className="mt-3 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-[var(--text-primary)] rounded-xl text-[9px] font-black uppercase tracking-widest transition-colors shadow-sm"
                          >
                            {activeTfIdx < trueFalseBateria.length - 1
                              ? "Siguiente Enunciado"
                              : "Ver Resultados"}
                          </button>
                        </motion.div>
                      ) : (
                        <div className="h-[52px]" />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
