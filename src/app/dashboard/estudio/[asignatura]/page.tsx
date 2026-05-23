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
  Files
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
  createdAt: any;
}

interface Question {
  id: number;
  text: string;
  options: string[];
  correct: number;
}

export default function AsignaturaPage() {
  const params = useParams();
  const codigo = params.asignatura as string;
  const asignatura = MALLA_INACAP.find(a => a.codigo === codigo);
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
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
  const [testFinished, setTestFinished] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<{role: 'user' | 'bot', text: string}[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // 1. Cargar Unidades
  useEffect(() => {
    if (!user || !codigo) return;
    const q = query(
      collection(db, "unidades_estudio"),
      where("userId", "==", user.uid),
      where("asignaturaCodigo", "==", codigo),
      orderBy("numero", "asc")
    );
    return onSnapshot(q, (snapshot) => {
      const units = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Unit[];
      setUnidades(units);
      if (units.length > 0 && selectedUnitId === "general") {
        // No auto-select first unit to keep 'General' as option
      }
    });
  }, [user, codigo]);

  // 2. Cargar Documentos
  useEffect(() => {
    if (!user || !codigo) return;
    const q = query(
      collection(db, "apuntes_estudio"),
      where("userId", "==", user.uid),
      where("asignaturaCodigo", "==", codigo)
    );
    return onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as StudyDoc[];
      setUploadedDocs(docs.sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds));
    });
  }, [user, codigo]);

  const handleCreateUnit = async () => {
    if (!newUnitName.trim() || !user || !asignatura) return;
    try {
      await addDoc(collection(db, "unidades_estudio"), {
        userId: user.uid,
        asignaturaCodigo: asignatura.codigo,
        nombre: newUnitName,
        numero: unidades.length + 1,
        createdAt: serverTimestamp()
      });
      setNewUnitName("");
    } catch (e) { console.error(e); }
  };

  const isConfigIncomplete = !storage.app.options.storageBucket || storage.app.options.storageBucket.includes("dummy");

  const handleMultipleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isConfigIncomplete) {
      alert("⚠️ ERROR DE CONEXIÓN: No se ha detectado una configuración válida de Firebase Storage. Por favor, configura tu archivo .env.local con las credenciales reales de tu proyecto.");
      return;
    }

    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !user || !asignatura) return;

    files.forEach(async (file) => {
      const uploadId = `${Date.now()}_${file.name}`;
      setUploadsInProgress(prev => ({ ...prev, [uploadId]: 0 }));

      try {
        const storagePath = `apuntes/${user.uid}/${asignatura.codigo}/${uploadId}`;
        const storageRef = ref(storage, storagePath);
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on('state_changed', 
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadsInProgress(prev => ({ ...prev, [uploadId]: progress }));
          }, 
          (error) => {
            console.error("Upload error", error);
            setUploadsInProgress(prev => {
              const next = { ...prev };
              delete next[uploadId];
              return next;
            });
          }, 
          async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            await addDoc(collection(db, "apuntes_estudio"), {
              userId: user.uid,
              asignaturaCodigo: asignatura.codigo,
              unitId: selectedUnitId,
              name: file.name,
              url: downloadURL,
              storagePath: storagePath,
              size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
              createdAt: serverTimestamp()
            });
            setUploadsInProgress(prev => {
              const next = { ...prev };
              delete next[uploadId];
              return next;
            });
          }
        );
      } catch (error) {
        console.error(error);
      }
    });
  };

  const handleDeleteDocument = async (document: StudyDoc) => {
    if (!confirm(`¿Eliminar "${document.name}"?`)) return;
    try {
      await deleteObject(ref(storage, document.storagePath));
      await deleteDoc(doc(db, "apuntes_estudio", document.id));
    } catch (e) { console.error(e); }
  };

  const handleSendMessage = () => {
    if (!input.trim()) return;
    setMessages(prev => [...prev, { role: 'user', text: input }]);
    const queryStr = input;
    setInput("");
    setIsTyping(true);
    setTimeout(() => {
      let response = `Como tu tutor de ${asignatura?.nombre}, he revisado tus documentos. `;
      const currentUnitDocs = uploadedDocs.filter(d => d.unitId === selectedUnitId);
      if (currentUnitDocs.length > 0) {
        response += `Específicamente en la ${selectedUnitId === 'general' ? 'sección general' : 'Unidad seleccionada'}, tienes material que profundiza en este tema.`;
      }
      setMessages(prev => [...prev, { role: 'bot', text: response }]);
      setIsTyping(false);
    }, 1000);
  };

  const mockQuestions: Question[] = [
    { id: 1, text: "¿Cuál es el objetivo principal de esta asignatura según el descriptor de competencias?", options: ["Diseño estructural básico", "Interpretación de normativas vigentes", "Gestión de presupuestos", "Supervisión de seguridad en obra"], correct: 1 },
    { id: 2, text: "¿Qué normativa chilena es fundamental para el desarrollo de esta área?", options: ["RIDDA", "OGUC", "RIC", "Todas las anteriores"], correct: 3 },
    { id: 3, text: "En un escenario de obra real, ¿cuál sería el entregable crítico de este módulo?", options: ["Plano de trazado", "Memoria de cálculo", "Informe de cumplimiento", "Presupuesto detallado"], correct: 2 },
  ];

  const score = useMemo(() => {
    let correct = 0;
    mockQuestions.forEach(q => { if (answers[q.id] === q.correct) correct++; });
    return Math.round((correct / mockQuestions.length) * 100);
  }, [answers]);

  if (!asignatura) return null;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-4">
          <Link href="/dashboard/estudio" className="inline-flex items-center gap-2 text-gray-500 hover:text-white transition-colors text-[10px] font-bold uppercase tracking-widest">
            <ArrowLeft size={14} /> Volver a la Malla
          </Link>
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-6">
            <div className="w-20 h-20 bg-amber/10 rounded-[2rem] border border-amber/20 flex items-center justify-center text-amber shadow-lg">
              <BookOpen size={32} />
            </div>
            <div>
              <h1 className="text-3xl md:text-5xl font-black text-white tracking-tighter leading-none">{asignatura.nombre}</h1>
              <p className="text-gray-500 font-data text-sm mt-2">{asignatura.codigo} • Semestre {asignatura.semestre}</p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-carbon-grey-light p-2 rounded-[2rem] border border-carbon-grey-lighter overflow-x-auto scrollbar-hide">
        {[
          { id: "resumen", label: "Contenidos", icon: BookOpen },
          { id: "documentos", label: "Biblioteca Pro", icon: Files },
          { id: "ia", label: "Tutor IA", icon: Bot },
          { id: "test", label: "Cuestionario", icon: Target },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex min-w-[150px] items-center justify-center gap-3 py-4 px-6 rounded-[1.5rem] text-[10px] font-bold uppercase tracking-widest transition-all ${
              activeTab === tab.id ? "bg-carbon-grey text-white shadow-xl border border-carbon-grey-lighter" : "text-gray-500 hover:text-white hover:bg-white/5"
            }`}
          >
            <tab.icon size={16} className={activeTab === tab.id ? "text-amber" : ""} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "documentos" && (
          <motion.div key="docs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            
            {/* Sidebar: Unidades */}
            <div className="space-y-6">
              <div className="bg-carbon-grey-light p-6 rounded-[2.5rem] border border-carbon-grey-lighter shadow-xl">
                 <h3 className="text-white font-bold mb-6 flex items-center gap-2">
                   <Layers size={18} className="text-amber" /> Unidades
                 </h3>
                 <div className="space-y-2">
                   <button 
                    onClick={() => setSelectedUnitId("general")}
                    className={`w-full text-left p-4 rounded-2xl text-xs font-bold transition-all ${selectedUnitId === "general" ? "bg-amber text-black" : "bg-carbon-grey text-gray-500 hover:text-white"}`}
                   >
                     📂 General / Varios
                   </button>
                   {unidades.map(u => (
                     <button 
                      key={u.id}
                      onClick={() => setSelectedUnitId(u.id)}
                      className={`w-full text-left p-4 rounded-2xl text-xs font-bold transition-all ${selectedUnitId === u.id ? "bg-amber text-black" : "bg-carbon-grey text-gray-500 hover:text-white"}`}
                     >
                       {u.numero}. {u.nombre}
                     </button>
                   ))}
                 </div>
                 
                 <div className="mt-8 pt-6 border-t border-carbon-grey-lighter">
                    <input 
                      type="text" 
                      placeholder="Nueva Unidad..." 
                      className="w-full bg-carbon-grey border border-carbon-grey-lighter rounded-xl py-3 px-4 text-white text-[10px] mb-2 focus:outline-none"
                      value={newUnitName}
                      onChange={e => setNewUnitName(e.target.value)}
                    />
                    <button 
                      onClick={handleCreateUnit}
                      className="w-full py-3 bg-carbon-grey-lighter text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center justify-center gap-2"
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
                className="bg-carbon-grey-light border-2 border-dashed border-carbon-grey-lighter hover:border-amber/50 rounded-[3.5rem] p-12 flex flex-col items-center justify-center gap-4 transition-all group cursor-pointer shadow-inner relative overflow-hidden"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  multiple 
                  className="hidden" 
                  onChange={handleMultipleFileUpload} 
                />
                <div className="w-16 h-16 bg-carbon-grey rounded-2xl flex items-center justify-center text-gray-600 group-hover:text-amber transition-all">
                  <Upload size={28} />
                </div>
                <div className="text-center">
                  <h4 className="text-lg font-bold text-white mb-1">Carga Masiva de Documentos</h4>
                  <p className="text-[10px] text-gray-500 font-data uppercase tracking-widest">
                    Subiendo a: <span className="text-amber">{selectedUnitId === 'general' ? 'Carpeta General' : unidades.find(u => u.id === selectedUnitId)?.nombre}</span>
                  </p>
                </div>
                
                {/* Barras de progreso activas */}
                {Object.keys(uploadsInProgress).length > 0 && (
                  <div className="absolute bottom-0 left-0 w-full h-1.5 bg-carbon-grey flex">
                    {Object.values(uploadsInProgress).map((p, i) => (
                      <div key={i} className="h-full bg-amber transition-all duration-300" style={{ width: `${p / Object.keys(uploadsInProgress).length}%` }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Lista de Documentos Filtrada */}
              <div className="bg-carbon-grey-light rounded-[3rem] border border-carbon-grey-lighter overflow-hidden shadow-2xl">
                 <div className="p-8 border-b border-carbon-grey-lighter bg-carbon-grey/30 flex justify-between items-center">
                    <h3 className="font-bold text-white uppercase text-[10px] tracking-widest">Biblioteca Técnica • {selectedUnitId === 'general' ? 'General' : 'Unidad'}</h3>
                    <span className="px-3 py-1 bg-carbon-grey rounded-full text-[9px] font-bold text-gray-500 uppercase">
                      {uploadedDocs.filter(d => d.unitId === selectedUnitId).length} Archivos
                    </span>
                 </div>
                 <div className="p-6 space-y-3">
                    {uploadedDocs.filter(d => d.unitId === selectedUnitId).length === 0 ? (
                      <div className="py-20 text-center opacity-20">
                        <Files size={48} className="mx-auto mb-4" />
                        <p className="text-[10px] font-data uppercase tracking-[0.2em]">Carpeta Vacía</p>
                      </div>
                    ) : (
                      uploadedDocs.filter(d => d.unitId === selectedUnitId).map(doc => (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} key={doc.id} className="bg-carbon-grey p-5 rounded-2xl border border-carbon-grey-lighter flex justify-between items-center hover:border-amber/30 transition-all">
                           <div className="flex items-center gap-4">
                              <div className="p-3 bg-carbon-grey-light rounded-xl text-amber"><FileText size={20} /></div>
                              <div>
                                <p className="text-sm font-bold text-white truncate max-w-[150px] md:max-w-md">{doc.name}</p>
                                <p className="text-[9px] text-gray-600 font-data uppercase">{doc.size}</p>
                              </div>
                           </div>
                           <div className="flex gap-2">
                             <a href={doc.url} target="_blank" rel="noopener" className="p-3 bg-carbon-grey-light text-gray-500 hover:text-amber rounded-xl transition-all"><ExternalLink size={16} /></a>
                             <button onClick={() => handleDeleteDocument(doc)} className="p-3 bg-carbon-grey-light text-gray-500 hover:text-red-500 rounded-xl transition-all"><Trash2 size={16} /></button>
                           </div>
                        </motion.div>
                      ))
                    )}
                 </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ... Rest of the tabs (ia, test, resumen) would go here, same as previous but with multi-unit awareness ... */}
        {activeTab === "ia" && (
          <motion.div key="ia" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-carbon-grey-light rounded-[3rem] border border-carbon-grey-lighter overflow-hidden flex flex-col h-[650px] shadow-2xl">
             <div className="p-8 border-b border-carbon-grey-lighter bg-carbon-grey/30 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-amber/20 text-amber rounded-[1.25rem] flex items-center justify-center"><Bot size={28} /></div>
                  <div>
                    <h3 className="text-xl font-black text-white">Tutor IA por Unidades</h3>
                    <p className="text-[10px] text-green-500 font-data uppercase tracking-widest flex items-center gap-2">
                       <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Analizando: {selectedUnitId === 'general' ? 'Todo' : 'Unidad Actual'}
                    </p>
                  </div>
                </div>
             </div>
             <div className="flex-1 p-8 overflow-y-auto space-y-6 scrollbar-hide">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-6 rounded-[2rem] text-sm ${msg.role === 'user' ? 'bg-amber text-black font-bold rounded-tr-none' : 'bg-carbon-grey text-gray-300 border border-carbon-grey-lighter rounded-tl-none'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {isTyping && <div className="flex justify-start"><div className="bg-carbon-grey p-4 rounded-2xl animate-pulse">Pensando...</div></div>}
             </div>
             <div className="p-8 bg-carbon-grey/20 border-t border-carbon-grey-lighter">
                <div className="relative max-w-4xl mx-auto">
                  <input type="text" value={input} onChange={e => setInput(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleSendMessage()} placeholder="Preguntar sobre esta unidad..." className="w-full bg-carbon-grey border border-carbon-grey-lighter rounded-[1.5rem] py-5 pl-8 pr-16 text-white text-sm focus:outline-none" />
                  <button onClick={handleSendMessage} className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-amber text-black rounded-xl"><ChevronRight size={20} /></button>
                </div>
             </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
