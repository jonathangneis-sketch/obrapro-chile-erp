"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, 
  BookOpen, 
  Layers, 
  Target, 
  Bot, 
  FileText, 
  Upload, 
  ChevronRight, 
  Sparkles, 
  CheckCircle2, 
  Timer, 
  Award, 
  AlertCircle,
  Play,
  RotateCcw,
  Plus,
  Loader2,
  Trash2,
  ExternalLink,
  FolderPlus,
  Files,
  X,
  Check,
  ChevronLeft,
  ChevronDown
} from "lucide-react";
import { MALLA_INACAP } from "@/data/mallaInacap";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { 
  ref, 
  uploadBytesResumable, 
  getDownloadURL, 
  deleteObject 
} from "firebase/storage";
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  orderBy
} from "firebase/firestore";
import { storage, db } from "@/lib/firebase";

interface Unit {
  id: string;
  nombre: string;
  numero: number;
}

interface StudyDoc {
  id: string;
  name: string;
  url: string;
  size: string;
  unitId: string;
  storagePath: string;
  createdAt: { seconds: number };
}

interface TDAQuestion {
  id: number;
  text: string;
  options: string[];
  correct: number;
  justification: string;
}

// ----------------------------------------------------
// TDA QUESTIONS DATABASE (CHILEAN CODES & CASES)
// ----------------------------------------------------
function getQuestionsForSubject(codigo: string, nombre: string): TDAQuestion[] {
  const normName = (nombre || "").toLowerCase();
  
  if (codigo === "CCCM05" || normName.includes("suelo")) {
    return [
      {
        id: 1,
        text: "Se ha realizado un análisis granulométrico y límites de Casagrande para un suelo de fundación. El laboratorio reporta un Límite Líquido (LL) de 45% y un Índice de Plasticidad (IP) de 25%. Según la norma chilena NCh1508 y el sistema SUCS, ¿cuál es la clasificación y decisión constructiva correcta?",
        options: [
          "Suelo MH (Limo de alta plasticidad). Se debe densificar con rodillo neumático sin reemplazo.",
          "Suelo CL (Arcilla de baja a mediana plasticidad). Es un suelo cohesivo de compresibilidad media; si la cota de fundación está sujeta a humedad variable, se debe evaluar el potencial de expansión o reemplazar con estabilizado granular.",
          "Suelo GP (Grava mal graduada). Excelente capacidad portante, apto para fundar directamente sin precauciones.",
          "Suelo CH (Arcilla de alta plasticidad). Requiere obligatoriamente fundaciones sobre pilotes de fuste liso."
        ],
        correct: 1,
        justification: "El Límite Líquido es menor a 50%, lo que descarta la alta plasticidad (H). Con un IP de 25% (> 7) y ubicándose por encima de la Línea A en la carta de plasticidad (NCh1508/SUCS), se clasifica como CL (Arcilla arcillosa inorgánica). Al ser un suelo cohesivo, su comportamiento depende fuertemente de la humedad, por lo que es propenso a cambios volumétricos medianos y asentamientos a largo plazo."
      },
      {
        id: 2,
        text: "Durante la fiscalización técnica (ITO) de la compactación de un terraplén de suelo fino para una base vial, el laboratorio reporta una humedad de terreno del 18%. La humedad óptima determinada en el ensayo Proctor Modificado (NCh1533) es de 12%. ¿Qué acción correctiva y decisión técnica debe tomar usted?",
        options: [
          "Aprobar la partida, ya que el agua extra facilita la lubricación de las partículas bajo cargas vibratorias.",
          "Rechazar el tramo. Ordenar la escarificación del material, dejar secar expuesto al sol/viento para reducir la humedad hasta el rango óptimo (12% ± 2%) y proceder a re-compactar antes del control de densidad.",
          "Instruir al contratista a añadir un 5% de arcilla expandida para absorber la humedad sobrante en terreno.",
          "Aumentar el número de pasadas del rodillo liso estático a 20 pasadas para forzar la salida del agua."
        ],
        correct: 1,
        justification: "Compactar un suelo con una humedad significativamente superior a la óptima (+6%) satura los poros y genera presiones intersticiales que impiden el acomodo de las partículas sólidas, provocando inestabilidad y deformaciones. Según la NCh1533, para alcanzar la Densidad Máxima Seca (D.M.S.) requerida, el suelo debe estar dentro de la tolerancia de la humedad óptima."
      },
      {
        id: 3,
        text: "En un proyecto vial se realiza el ensayo de Relación de Soporte de California (CBR). El laboratorio entrega un valor de CBR de 5% a la densidad máxima de diseño. ¿Para qué capa del pavimento es técnicamente aceptable este material?",
        options: [
          "Como material de Base Granular principal.",
          "Es inadmisible para cualquier capa del camino debido a su baja resistencia.",
          "Apto para Subrasante o Cuerpo de Terraplén, pero requiere una capa de Subbase y Base de mayor calidad encima debido a su baja capacidad de soporte.",
          "Es apto para ser colocado directamente debajo de la carpeta de rodado de hormigón."
        ],
        correct: 2,
        justification: "Un CBR del 5% representa un suelo de capacidad portante muy baja (típico de suelos arcillosos o limosos de subrasantes pobres). Las especificaciones técnicas chilenas del MOP exigen valores mínimos de CBR del 80% para Bases Granulares y 30% para Subbases. Por ende, este suelo solo sirve como subrasante de apoyo."
      },
      {
        id: 4,
        text: "Para un ensayo de corte directo en arena limpia, la envolvente de falla pasa por el origen (cohesión c = 0) y muestra un ángulo de fricción interna de 32°. ¿Cuál es la resistencia al corte del suelo si se aplica una presión normal de 100 kPa en el plano de falla?",
        options: [
          "62.5 kPa",
          "32.0 kPa",
          "0.0 kPa",
          "50.0 / Tan(32) kPa"
        ],
        correct: 0,
        justification: "Según la ley de falla de Mohr-Coulomb: Resistencia al corte t = c + o * tan(fi). Dado que c = 0 (arena limpia), t = 100 * tan(32°). Como tan(32°) ≈ 0.6249, la resistencia al corte es 100 * 0.6249 ≈ 62.5 kPa."
      }
    ];
  }

  if (codigo === "CCCD04" || normName.includes("eléctr")) {
    return [
      {
        id: 1,
        text: "Se proyecta un circuito de alumbrado residencial con una corriente de diseño calculada de 13.5 A. Usted especifica un disyuntor termomagnético de 16 A y conductor de 2.5 mm² tipo EVA canalizado en tubería embutida, con una ampacidad nominal de 18 A. ¿Cumple esta especificación con la Regla de Oro establecida en el Pliego Técnico RIC N° 03?",
        options: [
          "No cumple, porque el disyuntor de 16 A es muy pequeño para una corriente de diseño de 13.5 A.",
          "Sí cumple, ya que se satisface la relación fundamental: Idiseño (13.5 A) <= Idisyuntor (16 A) <= Iconductor (18 A).",
          "No cumple, porque la norma RIC N° 03 prohíbe el uso de protectores de 16 A en circuitos de alumbrado doméstico.",
          "Sí cumple, pero requiere cambiar el conductor por uno de 1.5 mm² para abaratar costos."
        ],
        correct: 1,
        justification: "De acuerdo con el Pliego Técnico RIC N° 03 (Sección de Protecciones), la capacidad nominal del termomagnético (In) debe ser mayor o igual a la corriente de diseño del circuito (Ib) para evitar disparos falsos, y menor o igual a la corriente admisible del cable (Iz) para asegurar que el conductor esté protegido ante sobrecargas continuas."
      },
      {
        id: 2,
        text: "Al efectuar el cálculo de caída de tensión para el alimentador principal que conecta el empalme exterior con el Tablero General de una vivienda, el cálculo arroja una caída de tensión de 3.8%. ¿Es admisible este valor bajo el Pliego Técnico RIC N° 10?",
        options: [
          "Sí, el límite máximo permitido para la caída de tensión en cualquier punto es del 5%.",
          "No, la caída de tensión máxima permitida en el alimentador principal es de 3.0%, para que la suma total con los subcircuitos no exceda el 5.0%.",
          "Sí, siempre que los subcircuitos tengan una caída de tensión menor al 1%.",
          "No, la normativa exige que la caída de tensión en alimentadores sea exactamente de 1.5%."
        ],
        correct: 1,
        justification: "El Pliego Técnico RIC N° 10 establece de forma explícita que la caída de tensión en alimentadores y subalimentadores no debe exceder el 3.0% de la tensión nominal. Para los circuitos finales de distribución, el límite es del 2.0%, sumando un máximo total consolidado de 5.0% desde el empalme hasta el extremo de la instalación."
      },
      {
        id: 3,
        text: "Usted diseña una instalación eléctrica comercial. El Pliego Técnico RIC N° 06 detalla las exigencias para la puesta a tierra de protección. ¿Cuál es el principal elemento de seguridad que se activa ante una corriente de fuga a tierra para proteger la vida de los usuarios?",
        options: [
          "El interruptor termomagnético de cabecera.",
          "El interruptor diferencial (sensibilidad de 30 mA) en conjunto con la puesta a tierra de protección.",
          "El medidor de energía bidireccional.",
          "El condensador de corrección de factor de potencia."
        ],
        correct: 1,
        justification: "El protector diferencial monitorea la suma vectorial de corrientes de fase y neutro. Si hay una diferencia (fuga) superior a 30 mA, el diferencial desconecta el circuito en milisegundos. La puesta a tierra de protección deriva las corrientes de falla a tierra para que la carcasa del artefacto no quede energizada."
      }
    ];
  }

  if (codigo === "CCCI04" || normName.includes("sanitar") || normName.includes("hidrául")) {
    return [
      {
        id: 1,
        text: "Se proyecta el trazado de alcantarillado domiciliario exterior para conectar una edificación con el colector público. El plano indica una pendiente del 1.8% en un tramo de tubería de PVC de 110 mm. Según el RIDDA chileno, ¿cuál es la decisión correcta?",
        options: [
          "Aprobar el plano, ya que 1.8% está dentro del rango general obligatorio sin restricciones.",
          "Rechazar el plano. La pendiente mínima obligatoria según el RIDDA es del 3.0% para tuberías exteriores de alcantarillado, a menos que existan restricciones topográficas justificadas técnicamente para bajar hasta un 1.0% o 2.0% garantizando velocidad de autolimpieza.",
          "Rechazar el plano e instruir subir la pendiente al 20%, que es la mínima de diseño.",
          "Aprobar el plano, ya que la pendiente estándar en Chile es de 1.0% para PVC doméstico."
        ],
        correct: 1,
        justification: "El reglamento RIDDA estipula que las pendientes de los colectores de alcantarillado deben situarse idealmente entre el 3% y el 15%. Bajar de esta pendiente (por ejemplo, a 1.8%) se considera una excepción de diseño por restricciones físicas del terreno y exige justificar que la velocidad mínima del flujo sea mayor a 0.6 m/s para arrastrar sólidos."
      },
      {
        id: 2,
        text: "Al diseñar una red domiciliaria de distribución de agua potable fría, el proyectista calcula que la velocidad en la matriz de cobre alcanza los 2.8 m/s en hora punta. De acuerdo con el RIDDA, ¿es aceptable esta velocidad hidráulica?",
        options: [
          "Sí, las tuberías de cobre soportan flujos veloces de hasta 4.0 m/s sin erosión.",
          "No, la velocidad máxima de diseño permitida en tuberías de agua potable domiciliarias es de 2.0 m/s (o hasta 2.5 m/s en tuberías de alimentación exterior) para evitar erosión del metal y ruidos por golpe de ariete.",
          "Sí, siempre que la presión sea superior a 15 metros de columna de agua (m.c.a.).",
          "No, la velocidad debe ser menor a 0.5 m/s para prevenir depósitos minerales."
        ],
        correct: 1,
        justification: "El RIDDA limita la velocidad del agua a un máximo de 2.0 m/s en la red interior de distribución para proteger los conductos de la erosión acelerada, evitar pérdidas de carga excesivas y mitigar ruidos molestos en el interior de la edificación."
      },
      {
        id: 3,
        text: "En una cámara de inspección domiciliaria donde confluyen dos ramales de descarga de alcantarillado, ¿qué resalto vertical (salto) exige la normativa en el radier de la canaleta abierta de la cámara?",
        options: [
          "Debe tener cota de fondo idéntica (0 cm de salto).",
          "Un salto mínimo de 2 cm en el sentido del flujo.",
          "Un salto de 15 cm mínimo para decantación.",
          "Un salto de 5 cm solo si una tubería es de mayor diámetro."
        ],
        correct: 1,
        justification: "Para absorber las pérdidas singulares producidas por la deflexión del flujo en la cámara y mantener el régimen hidráulico de autolimpieza, se exige un desnivel o resalto de radier de 2 centímetros como mínimo entre la tubería de entrada y la de salida de la cámara de inspección."
      }
    ];
  }

  if (codigo === "CCCP02" || normName.includes("cubica") || normName.includes("presupuesto")) {
    return [
      {
        id: 1,
        text: "Se necesita cubicar el volumen de hormigón estructural para 10 vigas de amarre de 25x35 cm de sección transversal y 4.20 metros de longitud cada una. Considerando un porcentaje de pérdida en obra del 5% por bombeo y colocación, ¿qué volumen total de hormigón premezclado debe solicitar?",
        options: [
          "3.68 m³",
          "3.86 m³",
          "4.05 m³",
          "3.50 m³"
        ],
        correct: 1,
        justification: "El volumen geométrico neto es: 10 * 0.25 m * 0.35 m * 4.20 m = 3.675 m³. Sumando la pérdida del 5% (multiplicando por 1.05) nos da: 3.675 * 1.05 = 3.858 m³. Redondeando a dos decimales, se solicitan 3.86 m³ a planta."
      },
      {
        id: 2,
        text: "En la elaboración de un Análisis de Precios Unitarios (APU) para la partida 'Excavación manual de fundaciones en terreno semiduro', el rendimiento de un jornalero se estima en 2.5 m³/día (jornada de 8 horas). Si el valor diario del jornalero es de $32,000, ¿cuál es el costo unitario de mano de obra líquida por metro cúbico?",
        options: [
          "$8,000 / m³",
          "$12,800 / m³",
          "$32,000 / m³",
          "$16,000 / m³"
        ],
        correct: 1,
        justification: "El costo unitario de mano de obra se calcula dividiendo el costo de la jornada diaria por el rendimiento diario: Costo unitario = $32,000 / 2.5 m³ = $12,800 por metro cúbico."
      }
    ];
  }

  if (codigo === "CCCE05" || normName.includes("estructur") || normName.includes("estabil")) {
    return [
      {
        id: 1,
        text: "Una viga de acero simplemente apoyada de 6 metros de longitud está sometida a una carga puntual 'P' en el centro de su luz. Según la estática clásica y resistencia de materiales, ¿dónde ocurre el momento flector máximo y cuál es su fórmula teórica?",
        options: [
          "En los apoyos de los extremos, con valor M = P * L / 2.",
          "En el punto de aplicación de la carga (centro de la luz), con valor M = P * L / 4.",
          "A un cuarto de la luz, con valor M = P * L / 8.",
          "En los apoyos de los extremos, con valor M = P * L / 8."
        ],
        correct: 1,
        justification: "Para una carga central puntual 'P' en una viga de longitud 'L' apoyada en sus extremos, las reacciones verticales son P/2 en cada extremo. El momento flector aumenta linealmente hasta el centro de la viga, donde alcanza su máximo valor de (P/2) * (L/2) = PL/4."
      },
      {
        id: 2,
        text: "En el análisis de cargas de una estructura metálica bajo la norma chilena NCh433 (Diseño Sísmico de Edificios), ¿cómo se define el esfuerzo de corte basal?",
        options: [
          "Es la fuerza vertical total ejercida por la gravedad sobre las fundaciones de la estructura.",
          "Es la fuerza horizontal de diseño total aplicada en la base del edificio debido a la aceleración del sismo de diseño.",
          "Es la tensión de corte máxima permitida en las vigas del primer piso.",
          "Es la resistencia de la zapata de fundación frente a presiones expansivas del suelo."
        ],
        correct: 1,
        justification: "El esfuerzo de corte basal es la fuerza cortante total acumulada que el sismo de diseño induce en el nivel de base del edificio, y se calcula en función de la zonificación sísmica, tipo de suelo, peso sísmico de la estructura y su período fundamental de vibración."
      }
    ];
  }

  // DEFAULT QUESTIONS
  return [
    {
      id: 1,
      text: "Durante la planificación temporal de una obra mediante el método del Camino Crítico (CPM), ¿qué significa que una actividad tenga una Holgura Total igual a cero?",
      options: [
        "Que la actividad se puede postergar sin afectar el término de la obra.",
        "Que la actividad es crítica; cualquier retraso en su inicio o duración postergará directamente la fecha de finalización del proyecto completo.",
        "Que la actividad no consume recursos financieros ni materiales.",
        "Que el costo unitario de la partida está mal calculado en el presupuesto base."
      ],
      correct: 1,
      justification: "La Holgura Total mide cuánto puede retrasarse una tarea sin atrasar el proyecto. Si la holgura es cero, significa que la actividad forma parte de la Ruta Crítica. Su control es prioritario para el Ingeniero Administrador u Oficina Técnica."
    },
    {
      id: 2,
      text: "De acuerdo a la Ley General de Urbanismo y Construcciones (LGUC) y la OGUC en Chile, ¿qué profesional en obra es el responsable directo de velar por el cumplimiento de las normas de construcción y especificaciones del proyecto en representación del mandante?",
      options: [
        "El Constructor Civil residente de obra.",
        "El Inspector Técnico de Obra (ITO), debidamente inscrito en el Registro del Minvu.",
        "El Prevencionista de Riesgos de la empresa constructora.",
        "El Director de Obras Municipales (DOM) del sector."
      ],
      correct: 1,
      justification: "El Inspector Técnico de Obra (ITO) es la persona natural o jurídica encargada de fiscalizar en terreno que la obra se ejecute conforme a las normas técnicas vigentes, las especificaciones técnicas del proyecto de arquitectura y de especialidades aprobadas por el calculista y proyectistas."
    },
    {
      id: 3,
      text: "Para evaluar la resistencia mecánica a la compresión de una partida de hormigón G30 según la norma NCh170, ¿a qué edad en días estándar curados bajo agua se deben ensayar las probetas cilíndricas en el laboratorio técnico?",
      options: [
        "A los 7 días únicamente.",
        "A los 28 días de edad.",
        "A los 90 días para permitir la hidratación lenta de puzolanas.",
        "A las 48 horas con curado a vapor acelerado."
      ],
      correct: 1,
      justification: "La resistencia nominal especificada para el hormigón estructural (como G30, que equivale a 30 MPa de resistencia cilíndrica) se define y mide convencionalmente a la edad de 28 días de curado controlado en laboratorio, según lo especificado por la norma de hormigón NCh170."
    }
  ];
}

export default function AsignaturaPage() {
  const params = useParams();
  const codigo = params.asignatura as string;
  const asignatura = MALLA_INACAP.find(a => a.codigo === codigo);
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"resumen" | "documentos" | "test" | "ia">("resumen");
  
  // State Unidades
  const [unidades, setUnidades] = useState<Unit[]>([]);
  const [newUnitName, setNewUnitName] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState<string>("general");
  
  // State Documentos
  const [uploadedDocs, setUploadedDocs] = useState<StudyDoc[]>([]);
  const [uploadsInProgress, setUploadsInProgress] = useState<Record<string, number>>({});
  
  // Test State
  const [testStarted, setTestStarted] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [confirmedAnswers, setConfirmedAnswers] = useState<Record<number, boolean>>({});
  const [testFinished, setTestFinished] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<{role: 'user' | 'bot', text: string}[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Load and seed state on mount
  useEffect(() => {
    setMounted(true);
    if (!codigo) return;

    // Load units
    let localUnits: Unit[] = [];
    const unitsKey = `unidades_estudio_${codigo}`;
    const storedUnits = localStorage.getItem(unitsKey);
    if (storedUnits) {
      localUnits = JSON.parse(storedUnits);
    } else {
      if (asignatura && asignatura.unidades && asignatura.unidades.length > 0) {
        localUnits = asignatura.unidades.map(u => ({
          id: String(u.id),
          nombre: u.nombre,
          numero: u.id
        }));
      } else {
        // Fallback standard structure
        localUnits = [
          { id: "1", nombre: "Unidad 1: Fundamentos y Normativa Básica", numero: 1 },
          { id: "2", nombre: "Unidad 2: Metodología y Aplicación Técnica", numero: 2 },
          { id: "3", nombre: "Unidad 3: Control de Calidad y Ensayos de Terreno", numero: 3 }
        ];
      }
      localStorage.setItem(unitsKey, JSON.stringify(localUnits));
    }
    setUnidades(localUnits);

    // Load documents
    let localDocs: StudyDoc[] = [];
    const docsKey = `apuntes_estudio_${codigo}`;
    const storedDocs = localStorage.getItem(docsKey);
    if (storedDocs) {
      localDocs = JSON.parse(storedDocs);
    } else {
      if (asignatura && asignatura.unidades) {
        asignatura.unidades.forEach(u => {
          u.documentos.forEach((d, idx) => {
            localDocs.push({
              id: `seeded_${u.id}_${idx}`,
              name: d.nombre,
              url: "#",
              size: "1.5 MB",
              unitId: String(u.id),
              storagePath: `seeded/${u.id}/${d.nombre}`,
              createdAt: { seconds: Date.now() / 1000 }
            });
          });
        });
      }
      localStorage.setItem(docsKey, JSON.stringify(localDocs));
    }
    setUploadedDocs(localDocs);

    // Initial greeting for chat
    const tutorMsg = {
      role: 'bot' as const,
      text: `¡Hola! Soy tu tutor especialista en **${asignatura?.nombre || "la asignatura"}**. Veo que tenemos esta asignatura activa en tu terminal técnica. ¿En qué temas normativos o prácticos te gustaría profundizar hoy?`
    };
    setMessages([tutorMsg]);
  }, [codigo, asignatura]);

  // Adjust units quantity
  const handleSetUnitsCount = (count: number) => {
    if (count < 1 || count > 10) return;
    let updated = [...unidades];
    if (count > unidades.length) {
      for (let i = unidades.length + 1; i <= count; i++) {
        updated.push({
          id: String(i),
          nombre: `Unidad ${i}: Nuevos Contenidos Técnicos`,
          numero: i
        });
      }
    } else if (count < unidades.length) {
      updated = updated.slice(0, count);
    }
    setUnidades(updated);
    localStorage.setItem(`unidades_estudio_${codigo}`, JSON.stringify(updated));
  };

  const handleCreateUnit = () => {
    if (!newUnitName.trim()) return;
    const nextNum = unidades.length + 1;
    const newUnit: Unit = {
      id: `unit_${Date.now()}`,
      nombre: `Unidad ${nextNum}: ${newUnitName.trim()}`,
      numero: nextNum
    };
    const updated = [...unidades, newUnit];
    setUnidades(updated);
    localStorage.setItem(`unidades_estudio_${codigo}`, JSON.stringify(updated));
    setNewUnitName("");
  };

  const handleMultipleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !asignatura) return;

    files.forEach(file => {
      const uploadId = `${Date.now()}_${file.name}`;
      setUploadsInProgress(prev => ({ ...prev, [uploadId]: 0 }));

      // Mock uploading animation
      let currentProgress = 0;
      const interval = setInterval(() => {
        currentProgress += 20;
        setUploadsInProgress(prev => ({ ...prev, [uploadId]: currentProgress }));

        if (currentProgress >= 100) {
          clearInterval(interval);
          const fileURL = URL.createObjectURL(file);
          const newDoc: StudyDoc = {
            id: `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: file.name,
            url: fileURL,
            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
            unitId: selectedUnitId,
            storagePath: `local/${codigo}/${file.name}`,
            createdAt: { seconds: Date.now() / 1000 }
          };

          setUploadedDocs(prev => {
            const updated = [newDoc, ...prev];
            localStorage.setItem(`apuntes_estudio_${codigo}`, JSON.stringify(updated));
            return updated;
          });

          setUploadsInProgress(prev => {
            const next = { ...prev };
            delete next[uploadId];
            return next;
          });
        }
      }, 100);
    });
  };

  const handleDeleteDocument = (docId: string) => {
    if (!confirm("¿Seguro que deseas eliminar este documento de la biblioteca?")) return;
    const updated = uploadedDocs.filter(d => d.id !== docId);
    setUploadedDocs(updated);
    localStorage.setItem(`apuntes_estudio_${codigo}`, JSON.stringify(updated));
  };

  // AI Tutor response simulation using registered documents context
  const handleSendMessage = () => {
    if (!input.trim() || !asignatura) return;
    const userQuery = input;
    setMessages(prev => [...prev, { role: 'user', text: userQuery }]);
    setInput("");
    setIsTyping(true);

    setTimeout(() => {
      let botResponse = "";
      const lowerQuery = userQuery.toLowerCase();
      const currentUnitDocs = uploadedDocs.filter(d => d.unitId === selectedUnitId);

      // Construct a highly detailed technical simulation citing materials
      if (codigo === "CCCM05" && (lowerQuery.includes("granulometr") || lowerQuery.includes("suelo") || lowerQuery.includes("proctor") || lowerQuery.includes("atterberg"))) {
        botResponse = `### Análisis del Tutor IA (Mecánica de Suelos)
Recibida tu consulta técnica sobre suelos. Revisando los documentos de la **Unidad 1 y 2**, específicamente:
* **Guía de Granulometría NCh1500.pdf**
* **Plantilla de Límites de Atterberg.xlsx**
* **Método Proctor Modificado NCh1533.pdf**

**Respuesta y Fundamento Técnico:**
1. **Curva Granulométrica (NCh1500)**: Para clasificar el suelo, determinamos primero el porcentaje que pasa por el tamiz R-200 (#200, 0.075 mm). Si es menor al 50%, el suelo es granular (grava o arena). Si es mayor o igual al 50%, se clasifica como suelo fino (limo o arcilla).
2. **Límites de Atterberg (NCh1508)**: El Límite Líquido (LL) y Límite Plástico (LP) nos permiten calcular el Índice de Plasticidad ($IP = LL - LP$). Graficando en la Carta de Plasticidad de Casagrande, definimos si el suelo fino es una arcilla de baja plasticidad (CL), arcilla de alta plasticidad (CH), limo (ML) o limo de alta plasticidad (MH).
3. **Compactación (NCh1533)**: Con el Ensayo Proctor Modificado se determina la Humedad Óptima. Compactar con una humedad mayor a la óptima provoca presiones de poros altas que inestabilizan la mezcla, impidiendo alcanzar la Densidad Máxima Seca (D.M.S.).

¿Te gustaría revisar el procedimiento de cálculo paso a paso para el ensayo Proctor o cómo graficar los límites?`;
      } else if (codigo === "CCCD04" && (lowerQuery.includes("ric") || lowerQuery.includes("eléctr") || lowerQuery.includes("caída") || lowerQuery.includes("protec"))) {
        botResponse = `### Análisis del Tutor IA (Instalaciones Eléctricas SEC)
Analizando tu consulta eléctrica basándome en los reglamentos chilenos **RIC N°01 a N°19** y tus apuntes:

**Respuesta y Criterios RIC 2021:**
1. **Regla de Oro de Protecciones (RIC N° 03)**: Recuerda que la especificación de tus disyuntores debe cumplir la inecuación: 
   $$I_{diseño} \\le I_{disyuntor} \\le I_{conductor}$$
2. **Caída de Tensión (RIC N° 10)**: La caída máxima permitida para alimentadores es de **3%** y para subcircuitos finales es de **2%** (máximo 5% total). Si tus cálculos exceden el 3% en el alimentador, debes aumentar la sección del conductor de cobre (ej: subir de 2.5 mm² a 4 mm²).
3. **Conductores**: El uso de conductores libres de halógenos tipo EVA (asociados a la norma RIC) es obligatorio en locales de reunión de personas y áreas residenciales de alta densidad.

¿Qué circuito o cálculo en específico te gustaría simular en este momento?`;
      } else if (codigo === "CCCI04" && (lowerQuery.includes("ridda") || lowerQuery.includes("alcantarillado") || lowerQuery.includes("sanitari") || lowerQuery.includes("cámara"))) {
        botResponse = `### Análisis del Tutor IA (Instalaciones Sanitarias RIDDA)
Entendido. Con respecto al diseño hidráulico de redes de agua potable o alcantarillado doméstico bajo el reglamento **RIDDA**:

**Parámetros de Diseño Clave:**
1. **Velocidad de Agua Potable**: La velocidad máxima de diseño en tuberías interiores es de **2.0 m/s** para evitar ruidos molestos y erosión por cavitación.
2. **Pendiente de Colectores de Alcantarillado**: La pendiente estándar obligatoria se sitúa entre el **3% y el 15%**. Una pendiente menor (hasta 1.0%) requiere aprobación de diseño justificando velocidades de autolimpieza mayores a 0.6 m/s.
3. **Salto de Solera en Cámaras**: En toda cámara de inspección domiciliaria donde existan cambios de dirección o confluencia de flujos, se debe estructurar un resalto vertical mínimo de **2 cm** en la canaleta abierta.

¿Deseas cubicar tuberías de PVC/Cobre o simular el diámetro del colector secundario?`;
      } else {
        botResponse = `### Análisis del Tutor IA
He revisado tu consulta sobre la asignatura **${asignatura.nombre}**.
Basándonos en la estructura de tus **${unidades.length} unidades** y el material didáctico disponible:

1. **Material Académico**: Tienes registrados **${currentUnitDocs.length} documentos** en la sección actual (${selectedUnitId === 'general' ? 'General' : 'Unidad seleccionada'}).
2. **Recomendación Académica**: Te sugiero estructurar resúmenes esquemáticos e incorporar especificaciones o normas chilenas (NCh) para asegurar la validez técnica de tus respuestas.

Dime en qué concepto técnico de esta asignatura deseas que profundicemos.`;
      }

      setMessages(prev => [...prev, { role: 'bot', text: botResponse }]);
      setIsTyping(false);
    }, 1200);
  };

  // TDA Quiz questions
  const tdaQuestions = useMemo(() => {
    return getQuestionsForSubject(codigo, asignatura?.nombre || "");
  }, [codigo, asignatura]);

  // Score & Grade logic
  const quizResults = useMemo(() => {
    let correctCount = 0;
    tdaQuestions.forEach((q, idx) => {
      if (answers[q.id] === q.correct) correctCount++;
    });
    const pct = tdaQuestions.length > 0 ? Math.round((correctCount / tdaQuestions.length) * 100) : 0;
    
    // Chilean grading scale (escala de notas 1.0 - 7.0 at 60% standard)
    let grade = 1.0;
    if (pct >= 60) {
      grade = 4.0 + ((pct - 60) / 40) * 3.0;
    } else {
      grade = 1.0 + (pct / 60) * 3.0;
    }
    const finalGrade = Number(grade.toFixed(1));

    return { correctCount, pct, grade: finalGrade };
  }, [answers, tdaQuestions]);

  // Save grade to local storage on finish
  useEffect(() => {
    if (testFinished && mounted) {
      const savedGrades = JSON.parse(localStorage.getItem("mpv_malla_grades") || "{}");
      savedGrades[codigo] = quizResults.grade;
      localStorage.setItem("mpv_malla_grades", JSON.stringify(savedGrades));
    }
  }, [testFinished, quizResults.grade, codigo, mounted]);

  // Academic coverage calculation
  const academicCoverage = useMemo(() => {
    if (unidades.length === 0) return 0;
    const coveredIds = unidades.filter(u => 
      uploadedDocs.some(d => d.unitId === u.id)
    ).length;
    return Math.round((coveredIds / unidades.length) * 100);
  }, [unidades, uploadedDocs]);

  // Dynamic feedback text based on coverage
  const dynamicFeedback = useMemo(() => {
    const uncovered = unidades.filter(u => !uploadedDocs.some(d => d.unitId === u.id));
    if (academicCoverage === 0) {
      return {
        status: "NULO",
        color: "text-red-600 bg-red-50 border-red-100",
        message: `⚠️ No se han registrado documentos en ninguna de las ${unidades.length} unidades. Te recomendamos ingresar a la pestaña "Biblioteca Pro" para asociar guías de clase, apuntes técnicos o normativas chilenas vigentes. Esto permitirá habilitar el análisis de cobertura y entrenar al Tutor IA.`
      };
    } else if (academicCoverage < 100) {
      const missingList = uncovered.map(u => `U${u.numero}`).join(", ");
      return {
        status: "INCOMPLETO",
        color: "text-amber-700 bg-amber-50 border-amber-100",
        message: `📈 Cobertura parcial detectada (${unidades.length - uncovered.length} de ${unidades.length} unidades cubiertas). Faltan documentos de apoyo en: ${missingList}. Por favor, completa el registro de material técnico en estas unidades para asegurar una preparación académica equilibrada y de alta fidelidad.`
      };
    } else {
      return {
        status: "OPTIMIZADO",
        color: "text-emerald-700 bg-emerald-50 border-emerald-100",
        message: `🔥 ¡Excelente cobertura! El 100% de tus unidades cuenta con material de estudio registrado. Tu Tutor IA está completamente contextualizado y listo para responder consultas de alta complejidad técnica y realizar simulaciones de examen.`
      };
    }
  }, [academicCoverage, unidades, uploadedDocs]);

  if (!asignatura) return null;
  if (!mounted) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Loader2 className="text-engineering-navy animate-spin" size={32} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-4">
          <Link href="/dashboard/estudio" className="inline-flex items-center gap-2 text-slate-400 hover:text-engineering-navy transition-colors text-[10px] font-bold uppercase tracking-widest">
            <ArrowLeft size={14} /> Volver a la Malla
          </Link>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-6">
            <div className="w-20 h-20 bg-slate-100 rounded-[2rem] border border-slate-200/60 flex items-center justify-center text-engineering-navy shadow-sm">
              <BookOpen size={32} />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl md:text-5xl font-black text-engineering-navy tracking-tighter leading-none">{asignatura.nombre}</h1>
                <span className="px-3 py-1 bg-engineering-navy text-white text-[9px] font-black rounded-full uppercase tracking-wider">
                  TDA Ready
                </span>
              </div>
              <p className="text-slate-400 font-data text-sm mt-2">{asignatura.codigo} • Semestre {asignatura.semestre} • Malla Oficial INACAP</p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-slate-50 p-2 rounded-[2rem] border border-slate-100 overflow-x-auto scrollbar-hide">
        {[
          { id: "resumen", label: "Contenidos", icon: BookOpen },
          { id: "documentos", label: "Biblioteca Pro", icon: Files },
          { id: "ia", label: "Tutor IA", icon: Bot },
          { id: "test", label: "Cuestionario TDA", icon: Target },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as "resumen" | "documentos" | "ia" | "test")}
            className={`flex-1 flex min-w-[150px] items-center justify-center gap-3 py-4 px-6 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest transition-all ${
              activeTab === tab.id 
                ? "bg-white text-engineering-navy shadow-sm border border-slate-200/60" 
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <tab.icon size={16} className={activeTab === tab.id ? "text-engineering-red" : ""} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        
        {/* TAB 1: CONTENIDOS & RETROALIMENTACIÓN */}
        {activeTab === "resumen" && (
          <motion.div 
            key="resumen" 
            initial={{ opacity: 0, y: 15 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -15 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Left Column: Subject info and units quantity selector */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                  <h3 className="text-engineering-navy font-black uppercase text-[11px] tracking-widest flex items-center gap-2">
                    <BookOpen size={16} className="text-engineering-red" /> Descripción Académica
                  </h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{asignatura.descripcion}</p>
                  
                  {/* Units Count Selector */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-engineering-navy font-bold text-sm">Configuración de Unidades</h4>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-data">Establece el número de unidades para la carga de documentos</p>
                    </div>
                    <div className="flex items-center gap-3 bg-slate-50 p-2 rounded-2xl border border-slate-100 w-fit">
                      <button 
                        onClick={() => handleSetUnitsCount(unidades.length - 1)}
                        disabled={unidades.length <= 1}
                        className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 flex items-center justify-center text-slate-800 border border-slate-100 disabled:opacity-30 disabled:cursor-not-allowed font-bold transition-all shadow-sm"
                      >
                        -
                      </button>
                      <span className="font-data text-engineering-navy font-black text-sm px-3 min-w-[32px] text-center">{unidades.length}</span>
                      <button 
                        onClick={() => handleSetUnitsCount(unidades.length + 1)}
                        disabled={unidades.length >= 10}
                        className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 flex items-center justify-center text-slate-800 border border-slate-100 disabled:opacity-30 disabled:cursor-not-allowed font-bold transition-all shadow-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Units List */}
                <div className="space-y-4">
                  <h3 className="text-engineering-navy font-black uppercase text-[11px] tracking-widest pl-4">
                    Programa Temático por Unidades
                  </h3>
                  {unidades.map(u => {
                    const unitDocs = uploadedDocs.filter(d => d.unitId === u.id);
                    return (
                      <div key={u.id} className="bg-white p-6 rounded-3xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-200/80 hover:shadow-md transition-all shadow-sm">
                        <div className="space-y-1">
                          <h4 className="text-slate-800 font-bold text-sm">Unidad {u.numero}: {u.nombre}</h4>
                          <p className="text-[10px] font-data uppercase tracking-wider flex items-center gap-2">
                            {unitDocs.length > 0 ? (
                              <span className="text-emerald-600 font-black flex items-center gap-1">
                                <CheckCircle2 size={12} /> {unitDocs.length} {unitDocs.length === 1 ? "documento" : "documentos"} registrado(s)
                              </span>
                            ) : (
                              <span className="text-amber-600 font-black flex items-center gap-1">
                                <AlertCircle size={12} /> Sin material de apoyo
                              </span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedUnitId(u.id);
                            setActiveTab("documentos");
                          }}
                          className="flex items-center justify-center gap-2 px-5 py-3 bg-slate-50 border border-slate-100 text-slate-600 hover:text-white hover:bg-engineering-navy hover:border-engineering-navy rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all"
                        >
                          <Plus size={14} /> Subir Material
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Coverage and dynamic feedback */}
              <div className="space-y-6">
                
                {/* Circular Gauge */}
                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center space-y-6">
                  <div>
                    <h3 className="text-engineering-navy font-black uppercase text-[11px] tracking-widest">Cobertura Académica</h3>
                    <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-1">Avance por carga de documentos</p>
                  </div>
                  
                  {/* Animated Circular Meter */}
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      {/* Gray track */}
                      <circle cx="50" cy="50" r="40" fill="transparent" stroke="#f1f5f9" strokeWidth="8" />
                      {/* Colored meter */}
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="40" 
                        fill="transparent" 
                        stroke={academicCoverage === 100 ? "#10b981" : academicCoverage > 0 ? "#f59e0b" : "#ef4444"} 
                        strokeWidth="8" 
                        strokeDasharray={2 * Math.PI * 40}
                        strokeDashoffset={((100 - academicCoverage) / 100) * (2 * Math.PI * 40)}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center">
                      <span className="text-3xl font-black text-slate-800 leading-none font-data">{academicCoverage}%</span>
                      <span className={`text-[8px] font-black uppercase tracking-widest mt-1 px-2 py-0.5 rounded-full ${
                        academicCoverage === 100 ? "text-emerald-600 bg-emerald-50" : academicCoverage > 0 ? "text-amber bg-amber/10" : "text-red-600 bg-red-50"
                      }`}>{dynamicFeedback.status}</span>
                    </div>
                  </div>

                  <div className="w-full text-left p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400 uppercase font-black tracking-wider text-[9px]">Unidades Cubiertas:</span>
                    <span className="text-engineering-navy font-bold font-data">{unidades.filter(u => uploadedDocs.some(d => d.unitId === u.id)).length} de {unidades.length}</span>
                  </div>
                </div>

                {/* Feedback Panel */}
                <div className={`p-6 rounded-[2rem] border shadow-md flex gap-4 ${dynamicFeedback.color}`}>
                  <div className="space-y-2">
                    <h4 className="font-black uppercase text-[10px] tracking-wider flex items-center gap-2">
                      <Sparkles size={14} /> Diagnóstico Técnico del Sistema
                    </h4>
                    <p className="text-xs leading-relaxed opacity-95">{dynamicFeedback.message}</p>
                    
                    {/* Course specific suggestion */}
                    <div className="pt-2 text-[10px] italic opacity-80 border-t border-slate-200/40 mt-2">
                      {codigo === "CCCM05" ? "💡 Recomendación Especializada: Sube el ensayo Proctor NCh1533 y límites Casagrande NCh1508 para afinar las respuestas de tu Tutor IA." :
                       codigo === "CCCD04" ? "💡 Recomendación Especializada: Asegúrate de incluir los pliegos técnicos RIC N° 02, 03 y 10 vigentes." :
                       codigo === "CCCI04" ? "💡 Recomendación Especializada: Carga manuales del reglamento RIDDA para analizar pendientes y resaltos sanitarios." :
                       "💡 Recomendación Especializada: Carga apuntes oficiales del descriptor de la asignatura para alinear el banco de preguntas."}
                    </div>
                  </div>
                </div>

              </div>

            </div>
          </motion.div>
        )}

        {/* TAB 2: BIBLIOTECA PRO (DOCUMENTOS) */}
        {activeTab === "documentos" && (
          <motion.div 
            key="docs" 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-4 gap-8"
          >
            
            {/* Sidebar: Unidades */}
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                 <h3 className="text-engineering-navy font-bold mb-6 flex items-center gap-2 text-[11px] uppercase tracking-wider">
                   <Layers size={18} className="text-engineering-red" /> Carpetas de Unidades
                 </h3>
                 <div className="space-y-2">
                   <button 
                    onClick={() => setSelectedUnitId("general")}
                    className={`w-full text-left p-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-between ${
                      selectedUnitId === "general" 
                        ? "bg-engineering-navy text-white shadow-md font-bold" 
                        : "bg-slate-50 border border-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                    }`}
                   >
                     <span>📂 General / Varios</span>
                     <span className={`px-2 py-0.5 rounded-full text-[9px] ${selectedUnitId === "general" ? "bg-white/10 text-white" : "bg-slate-200/50 text-slate-500"}`}>
                       {uploadedDocs.filter(d => d.unitId === "general").length}
                     </span>
                   </button>
                   {unidades.map(u => (
                     <button 
                      key={u.id}
                      onClick={() => setSelectedUnitId(u.id)}
                      className={`w-full text-left p-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-between ${
                        selectedUnitId === u.id 
                          ? "bg-engineering-navy text-white shadow-md font-bold" 
                          : "bg-slate-50 border border-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                      }`}
                     >
                       <span className="truncate mr-2">U{u.numero}. {u.nombre}</span>
                       <span className={`px-2 py-0.5 rounded-full text-[9px] flex-shrink-0 ${selectedUnitId === u.id ? "bg-white/10 text-white" : "bg-slate-200/50 text-slate-500"}`}>
                         {uploadedDocs.filter(d => d.unitId === u.id).length}
                       </span>
                     </button>
                   ))}
                 </div>
                 
                 <div className="mt-8 pt-6 border-t border-slate-100">
                    <input 
                      type="text" 
                      placeholder="Nueva Unidad..." 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3 px-4 text-slate-800 text-[10px] mb-2 focus:outline-none focus:border-engineering-navy/40 focus:bg-white"
                      value={newUnitName}
                      onChange={e => setNewUnitName(e.target.value)}
                    />
                    <button 
                      onClick={handleCreateUnit}
                      className="w-full py-3 bg-slate-100 text-slate-700 hover:text-engineering-navy rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200/50 transition-all flex items-center justify-center gap-2"
                    >
                      <FolderPlus size={14} /> Registrar Unidad
                    </button>
                 </div>
              </div>
            </div>

            {/* Main: Carga y Lista */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* Dropzone Multi-Archivo */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="bg-slate-50/50 border-2 border-dashed border-slate-200 hover:border-engineering-navy/40 hover:bg-slate-50 rounded-[3.5rem] p-12 flex flex-col items-center justify-center gap-4 transition-all group cursor-pointer shadow-inner relative overflow-hidden"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  multiple 
                  className="hidden" 
                  onChange={handleMultipleFileUpload} 
                />
                <div className="w-16 h-16 bg-white border border-slate-100 rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-engineering-red transition-all shadow-md">
                  <Upload size={28} />
                </div>
                <div className="text-center">
                  <h4 className="text-lg font-bold text-engineering-navy mb-1">Carga Masiva de Documentos</h4>
                  <p className="text-[10px] text-slate-400 font-data uppercase tracking-widest">
                    Subiendo a: <span className="text-engineering-red font-black">{selectedUnitId === 'general' ? 'Carpeta General' : `Unidad ${unidades.find(u => u.id === selectedUnitId)?.numero}`}</span>
                  </p>
                </div>
                
                {/* Simulated uploads progress */}
                {Object.keys(uploadsInProgress).length > 0 && (
                  <div className="absolute bottom-0 left-0 w-full h-1.5 bg-slate-100 flex">
                    {Object.values(uploadsInProgress).map((p, i) => (
                      <div key={i} className="h-full bg-engineering-red transition-all duration-300 animate-pulse" style={{ width: `${p / Object.keys(uploadsInProgress).length}%` }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Lista de Documentos Filtrada */}
              <div className="bg-white rounded-[3rem] border border-slate-100 overflow-hidden shadow-sm">
                 <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
                    <h3 className="font-bold text-engineering-navy uppercase text-[10px] tracking-widest">
                      Material Registrado • {selectedUnitId === 'general' ? 'Carpeta General' : `Unidad ${unidades.find(u => u.id === selectedUnitId)?.numero}`}
                    </h3>
                    <span className="px-3 py-1 bg-slate-50 border border-slate-100 rounded-full text-[9px] font-bold text-slate-500 uppercase font-data">
                      {uploadedDocs.filter(d => d.unitId === selectedUnitId).length} Archivo(s)
                    </span>
                 </div>
                 <div className="p-6 space-y-3">
                    {uploadedDocs.filter(d => d.unitId === selectedUnitId).length === 0 ? (
                      <div className="py-20 text-center opacity-40">
                        <Files size={48} className="mx-auto mb-4 text-slate-300" />
                        <p className="text-[10px] font-data uppercase tracking-[0.2em] text-slate-400 font-bold">Carpeta Vacía</p>
                        <p className="text-[9px] text-slate-300 uppercase mt-1">Sube archivos en el panel superior</p>
                      </div>
                    ) : (
                      uploadedDocs.filter(d => d.unitId === selectedUnitId).map(doc => (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={doc.id} className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100 flex justify-between items-center hover:border-slate-200 transition-all">
                           <div className="flex items-center gap-4">
                              <div className="p-3 bg-white border border-slate-100 rounded-xl text-engineering-red"><FileText size={20} /></div>
                              <div>
                                <p className="text-sm font-bold text-slate-800 truncate max-w-[150px] md:max-w-md">{doc.name}</p>
                                <p className="text-[9px] text-slate-400 font-data uppercase">{doc.size} • {doc.id.startsWith("seeded_") ? "Syllabus Oficial" : "Subida Local"}</p>
                              </div>
                           </div>
                           <div className="flex gap-2">
                             <a 
                               href={doc.url} 
                               download={doc.name}
                               target="_blank" 
                               rel="noopener noreferrer" 
                               onClick={(e) => {
                                 if (doc.url === "#") {
                                   e.preventDefault();
                                   alert(`Simulación: Abriendo documento oficial "${doc.name}" desde la biblioteca base.`);
                                 }
                               }}
                               className="p-3 bg-white border border-slate-100 text-slate-400 hover:text-engineering-navy rounded-xl transition-all shadow-sm"
                             >
                               <ExternalLink size={16} />
                             </a>
                             <button 
                               onClick={() => handleDeleteDocument(doc.id)} 
                               className="p-3 bg-white border border-slate-100 text-slate-400 hover:text-red-500 rounded-xl transition-all shadow-sm"
                             >
                               <Trash2 size={16} />
                             </button>
                           </div>
                        </motion.div>
                      ))
                    )}
                 </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 3: TUTOR IA */}
        {activeTab === "ia" && (
          <motion.div 
            key="ia" 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -20 }}
            className="bg-white rounded-[3rem] border border-slate-100 overflow-hidden flex flex-col h-[650px] shadow-sm"
          >
             <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-slate-50 border border-slate-100 text-engineering-red rounded-[1.25rem] flex items-center justify-center shadow-inner"><Bot size={28} /></div>
                  <div>
                    <h3 className="text-xl font-black text-engineering-navy">Tutor Especialista</h3>
                    <p className="text-[10px] text-emerald-600 font-data uppercase tracking-widest flex items-center gap-2">
                       <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Contextualizado con {uploadedDocs.length} documentos
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block text-right">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ASIGNATURA</span>
                  <p className="text-xs font-bold text-engineering-navy">{asignatura.nombre}</p>
                </div>
             </div>
             
             {/* Chat log */}
             <div className="flex-1 p-8 overflow-y-auto space-y-6 bg-slate-50/20 scrollbar-hide">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-6 rounded-[2rem] text-xs leading-relaxed font-bold shadow-sm ${
                      msg.role === 'user' 
                        ? 'bg-engineering-navy text-white rounded-tr-none' 
                        : 'bg-white text-slate-700 border border-slate-100 rounded-tl-none'
                    }`}>
                      {msg.role === 'bot' ? (
                        <div className="space-y-4">
                          {msg.text.split("\n\n").map((paragraph, pIdx) => {
                            if (paragraph.startsWith("###")) {
                              return <h4 key={pIdx} className="text-engineering-navy font-black text-sm mt-2 uppercase tracking-wide">{paragraph.replace("### ", "")}</h4>;
                            }
                            if (paragraph.startsWith("*")) {
                              return (
                                <ul key={pIdx} className="list-disc pl-5 space-y-1 text-slate-600">
                                  {paragraph.split("\n").map((li, liIdx) => (
                                    <li key={liIdx}>{li.replace("* ", "")}</li>
                                  ))}
                                </ul>
                              );
                            }
                            return <p key={pIdx}>{paragraph}</p>;
                          })}
                        </div>
                      ) : (
                        msg.text
                      )}
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-100 p-5 rounded-2xl rounded-tl-none text-slate-400 text-xs flex items-center gap-3 shadow-sm">
                      <Loader2 size={16} className="animate-spin text-engineering-red" />
                      <span>Tutor analizando documentos y redactando respuesta...</span>
                    </div>
                  </div>
                )}
             </div>

             {/* Input Bar */}
             <div className="p-8 bg-white border-t border-slate-100">
                <div className="relative max-w-4xl mx-auto">
                  <input 
                    type="text" 
                    value={input} 
                    onChange={e => setInput(e.target.value)} 
                    onKeyPress={e => e.key === 'Enter' && handleSendMessage()} 
                    placeholder={`Pregúntame sobre ${asignatura.nombre} o tus archivos...`} 
                    className="w-full bg-slate-50 border border-slate-100 rounded-[1.5rem] py-5 pl-8 pr-16 text-slate-800 text-sm focus:outline-none focus:bg-white focus:border-engineering-navy/30 focus:ring-2 focus:ring-engineering-navy/5 shadow-inner" 
                  />
                  <button 
                    onClick={handleSendMessage} 
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-engineering-navy hover:bg-slate-800 text-white rounded-xl transition-all shadow-md"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
             </div>
          </motion.div>
        )}

        {/* TAB 4: CUESTIONARIO TDA */}
        {activeTab === "test" && (
          <motion.div 
            key="test" 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            
            {!testStarted && !testFinished && (
              <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm text-center max-w-2xl mx-auto space-y-8 py-16">
                <div className="w-20 h-20 bg-slate-50 border border-slate-100 rounded-[2.2rem] flex items-center justify-center text-engineering-red mx-auto shadow-inner">
                  <Target size={36} />
                </div>
                <div className="space-y-4">
                  <h3 className="text-2xl md:text-3xl font-black text-engineering-navy leading-none">Cuestionario de Toma de Decisiones (TDA)</h3>
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-data">Exigencia Académica: Nivel Profesional 60%</p>
                  <p className="text-slate-600 text-sm leading-relaxed max-w-lg mx-auto">
                    Este simulador académico evalúa tu capacidad para resolver casos reales en terreno aplicando normativas técnicas de construcción chilenas. Cada respuesta incorrecta restará efectividad técnica, y tu promedio curricular global se actualizará en base a la calificación final obtenida.
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-around text-center max-w-md mx-auto text-xs font-data">
                  <div>
                    <span className="text-slate-400 block font-bold">PREGUNTAS</span>
                    <span className="text-engineering-navy font-black text-sm">{tdaQuestions.length} Casos</span>
                  </div>
                  <div className="border-r border-slate-200 h-8 self-center" />
                  <div>
                    <span className="text-slate-400 block font-bold">ESCALA</span>
                    <span className="text-engineering-navy font-black text-sm">1.0 a 7.0 (Chile)</span>
                  </div>
                  <div className="border-r border-slate-200 h-8 self-center" />
                  <div>
                    <span className="text-slate-400 block font-bold">DURACIÓN</span>
                    <span className="text-engineering-navy font-black text-sm">Simulada</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setAnswers({});
                    setConfirmedAnswers({});
                    setCurrentQuestionIdx(0);
                    setTestStarted(true);
                  }}
                  className="w-full sm:w-auto px-12 py-5 bg-engineering-navy hover:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-lg flex items-center justify-center gap-3 mx-auto"
                >
                  <Play size={16} /> Iniciar Evaluación TDA
                </button>
              </div>
            )}

            {testStarted && !testFinished && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Side: Question progress and active card */}
                <div className="lg:col-span-8 space-y-6">
                  
                  {/* Gauge */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-100 flex justify-between items-center shadow-sm">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-black">
                      Evaluando: Asignatura {codigo}
                    </span>
                    <div className="flex items-center gap-4">
                      <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
                        <div 
                          className="h-full bg-engineering-red transition-all duration-300"
                          style={{ width: `${((currentQuestionIdx + 1) / tdaQuestions.length) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-black text-engineering-navy font-data">
                        {currentQuestionIdx + 1} / {tdaQuestions.length}
                      </span>
                    </div>
                  </div>

                  {/* Question Card */}
                  <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-md space-y-6">
                    <div className="space-y-2">
                      <span className="px-3 py-1 bg-slate-100 border border-slate-200/60 text-engineering-navy text-[9px] font-black rounded-md uppercase tracking-wider">
                        Caso Situacional N° {tdaQuestions[currentQuestionIdx].id}
                      </span>
                      <h4 className="text-lg font-black text-engineering-navy leading-snug">
                        {tdaQuestions[currentQuestionIdx].text}
                      </h4>
                    </div>

                    {/* Alternatives list */}
                    <div className="space-y-3">
                      {tdaQuestions[currentQuestionIdx].options.map((opt, optIdx) => {
                        const isSelected = answers[tdaQuestions[currentQuestionIdx].id] === optIdx;
                        const isConfirmed = confirmedAnswers[currentQuestionIdx];
                        const isCorrectOpt = tdaQuestions[currentQuestionIdx].correct === optIdx;
                        
                        let optStyle = "bg-white border-slate-100 text-slate-600 hover:border-slate-300";
                        if (isSelected && !isConfirmed) {
                          optStyle = "bg-amber-500/5 border-amber text-amber-700 shadow-sm";
                        } else if (isConfirmed) {
                          if (isCorrectOpt) {
                            optStyle = "bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm";
                          } else if (isSelected && !isCorrectOpt) {
                            optStyle = "bg-red-50 border-red-500 text-red-700";
                          } else {
                            optStyle = "bg-slate-50/50 border-slate-100 text-slate-400 opacity-60";
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            disabled={isConfirmed}
                            onClick={() => {
                              setAnswers(prev => ({ ...prev, [tdaQuestions[currentQuestionIdx].id]: optIdx }));
                            }}
                            className={`w-full text-left p-5 rounded-2xl border text-xs font-bold transition-all flex items-start gap-4 ${optStyle}`}
                          >
                            <span className="w-6 h-6 rounded-lg bg-slate-100 border border-slate-200/50 flex items-center justify-center text-[10px] text-slate-500 font-data flex-shrink-0 mt-0.5">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Action buttons */}
                    <div className="pt-6 border-t border-slate-100 flex justify-end">
                      {!confirmedAnswers[currentQuestionIdx] ? (
                        <button
                          disabled={answers[tdaQuestions[currentQuestionIdx].id] === undefined}
                          onClick={() => {
                            setConfirmedAnswers(prev => ({ ...prev, [currentQuestionIdx]: true }));
                          }}
                          className="px-8 py-4 bg-engineering-navy hover:bg-slate-800 text-white disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md"
                        >
                          Confirmar Decisión
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            if (currentQuestionIdx + 1 < tdaQuestions.length) {
                              setCurrentQuestionIdx(prev => prev + 1);
                            } else {
                              setTestFinished(true);
                            }
                          }}
                          className="px-8 py-4 bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md"
                        >
                          {currentQuestionIdx + 1 < tdaQuestions.length ? "Siguiente Pregunta" : "Finalizar Evaluación"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Side: Technical justification feedback */}
                <div className="lg:col-span-4 space-y-6">
                  {confirmedAnswers[currentQuestionIdx] ? (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="space-y-6"
                    >
                      {/* Immediate score banner */}
                      {answers[tdaQuestions[currentQuestionIdx].id] === tdaQuestions[currentQuestionIdx].correct ? (
                        <div className="bg-emerald-50 border border-emerald-100 text-emerald-700 p-6 rounded-3xl flex items-start gap-4 shadow-sm">
                          <Check className="p-1 bg-emerald-500 text-white rounded-full mt-0.5 flex-shrink-0" size={20} />
                          <div>
                            <h4 className="font-black text-sm uppercase tracking-wide">¡Decisión Correcta!</h4>
                            <p className="text-[11px] opacity-90 mt-1">Has aplicado la recomendación normativa y criterios de diseño oficiales.</p>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-red-50 border border-red-100 text-red-600 p-6 rounded-3xl flex items-start gap-4 shadow-sm">
                          <X className="p-1 bg-red-500 text-white rounded-full mt-0.5 flex-shrink-0" size={20} />
                          <div>
                            <h4 className="font-black text-sm uppercase tracking-wide">Decisión Errónea</h4>
                            <p className="text-[11px] opacity-90 mt-1">La alternativa seleccionada compromete la seguridad o incumple la norma técnica vigente.</p>
                          </div>
                        </div>
                      )}

                      {/* Detailed technical rationale */}
                      <div className="bg-slate-50 border border-slate-200/60 p-6 rounded-3xl shadow-sm space-y-4">
                        <h4 className="text-engineering-navy font-black text-[10px] tracking-widest uppercase flex items-center gap-2">
                          <Sparkles size={14} className="text-engineering-red" /> Fundamento Normativo
                        </h4>
                        <p className="text-slate-600 text-xs leading-relaxed">
                          {tdaQuestions[currentQuestionIdx].justification}
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="bg-slate-50/50 p-8 rounded-[2rem] border border-slate-200/50 shadow-inner text-center py-20 opacity-40">
                      <Target size={36} className="mx-auto mb-4 text-slate-300" />
                      <p className="text-[10px] font-data uppercase tracking-widest text-slate-400 font-black">Esperando Decisión</p>
                      <p className="text-[9px] text-slate-300 mt-1 uppercase font-bold">Confirma tu alternativa de la izquierda para desplegar el sustento normativo</p>
                    </div>
                  )}
                </div>

              </div>
            )}

            {testFinished && (
              <div className="bg-white p-10 rounded-[3.5rem] border border-slate-100 shadow-md text-center max-w-md mx-auto space-y-8 py-16">
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-engineering-navy tracking-tighter uppercase">Resultados Consolidados</h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-data">Academia Estudios MVP v6.0</p>
                </div>

                {/* Score Circular gauge */}
                <div className="relative w-40 h-40 flex items-center justify-center mx-auto">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="transparent" stroke="#f1f5f9" strokeWidth="8" />
                    <circle 
                      cx="50" 
                      cy="50" 
                      r="40" 
                      fill="transparent" 
                      stroke={quizResults.grade >= 4.0 ? "#10b981" : "#ef4444"} 
                      strokeWidth="8" 
                      strokeDasharray={2 * Math.PI * 40}
                      strokeDashoffset={((100 - quizResults.pct) / 100) * (2 * Math.PI * 40)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center justify-center">
                    <span className="text-4xl font-black text-slate-800 font-data">{quizResults.grade.toFixed(1)}</span>
                    <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full mt-1 ${
                      quizResults.grade >= 4.0 ? "text-emerald-600 bg-emerald-50" : "text-red-600 bg-red-50"
                    }`}>{quizResults.grade >= 4.0 ? "APROBADO" : "REPROBADO"}</span>
                  </div>
                </div>

                <div className="space-y-3 max-w-xs mx-auto">
                  <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                    <span className="text-slate-400">Respuestas Correctas:</span>
                    <span className="text-engineering-navy font-bold">{quizResults.correctCount} de {tdaQuestions.length}</span>
                  </div>
                  <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                    <span className="text-slate-400">Porcentaje Logro:</span>
                    <span className="text-engineering-navy font-bold">{quizResults.pct}%</span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 italic max-w-xs mx-auto">
                  {quizResults.grade >= 6.0 ? "🎖️ ¡Rendimiento Sobresaliente! Tienes un excelente criterio normativo y de seguridad en obra." :
                   quizResults.grade >= 4.0 ? "👍 Aprobado. Has superado el umbral básico de toma de decisiones técnicas, pero se recomienda repasar las justificaciones." :
                   "❌ Reprobado. Es necesario revisar en detalle los pliegos técnicos e informes de ensayo antes de volver a intentar la simulación."}
                </p>

                <div className="pt-4 flex gap-4 justify-center">
                  <button
                    onClick={() => {
                      setAnswers({});
                      setConfirmedAnswers({});
                      setCurrentQuestionIdx(0);
                      setTestFinished(false);
                      setTestStarted(true);
                    }}
                    className="flex-1 py-4 bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <RotateCcw size={14} /> Reintentar
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab("resumen");
                      setTestFinished(false);
                      setTestStarted(false);
                    }}
                    className="flex-1 py-4 bg-engineering-navy hover:bg-slate-800 text-white font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-sm"
                  >
                    Volver a Contenidos
                  </button>
                </div>
              </div>
            )}

          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
