"use client";

import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowRight, ArrowLeft, Check, HardHat, FileText, ShieldCheck, Building, Users } from "lucide-react";
import { useRouter } from "next/navigation";

/**
 * Registro de proyecto — coherencia de licitación chilena.
 * 4 pasos según la taxonomía de antecedentes (administrativo/contractual/legal):
 *   1. Identificación · 2. Contrato · 3. Legal y garantías · 4. Equipo
 * El proyecto nace en estado "estudio" (fase de oferente). Los antecedentes
 * económicos (cubicación → APU → presupuesto) se cargan DENTRO del proyecto.
 */
const TOTAL_STEPS = 4;

export default function NuevoProyectoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    // Identificación
    nombre: "",
    tipo: "edificacion",
    cliente: "",          // mandante
    mandanteRut: "",
    direccion: "",
    comuna: "",
    region: "",
    // Contrato
    modalidadLicitacion: "publica",
    modalidadContrato: "suma_alzada",
    fechaInicio: "",
    fechaTermino: "",
    multaAtraso: "",
    presupuestoTotal: 0,  // referencial del mandante (opcional)
    // Legal y garantías
    ito: "",
    permisoDOM: "",
    garantiaSeriedad: "",
    garantiaFielCumplimiento: "",
    anticipo: "",
    // Equipo
    administradorObra: "",
    jefeTerreno: "",
    // Estado de ciclo de vida — nace en Estudio/Oferta
    estado: "estudio",
    avance: 0,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: name === "presupuestoTotal" ? Number(value) : value }));
  };

  const handleNext = () => setStep(s => Math.min(s + 1, TOTAL_STEPS));
  const handlePrev = () => setStep(s => Math.max(s - 1, 1));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sesion?.organizationId) return;
    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, data: formData }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 403 && json?.upgrade) {
        alert(json.error ?? "Alcanzaste el límite de proyectos de tu plan. Actualiza a Pro para crear más.");
        router.push("/dashboard/billing");
        return;
      }
      if (!res.ok) throw new Error(json?.error ?? "No se pudo crear el proyecto");
      router.push("/dashboard/proyectos");
    } catch (error) {
      console.error("Error creando proyecto", error);
      alert(error instanceof Error ? error.message : "Error al crear el proyecto");
      setSaving(false);
    }
  };

  const inputStyle = {
    width: "100%", padding: "10px 14px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: "6px",
    color: "var(--text-primary)", fontSize: "14px", outline: "none",
  };
  const labelStyle = {
    display: "block", marginBottom: "8px", fontSize: "11px", fontWeight: 600,
    color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.05em",
  };
  const notaStyle = {
    gridColumn: "span 2", padding: "14px 16px", background: "var(--bg-elevated)",
    borderRadius: "8px", border: "1px dashed var(--border-subtle)",
    fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5, margin: 0,
  };

  const steps = [
    { num: 1, title: "Identificación", icon: <Building size={16} /> },
    { num: 2, title: "Contrato", icon: <FileText size={16} /> },
    { num: 3, title: "Legal y garantías", icon: <ShieldCheck size={16} /> },
    { num: 4, title: "Equipo", icon: <Users size={16} /> },
  ];

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <div style={{ marginBottom: "32px", textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "48px", height: "48px", borderRadius: "12px", background: "var(--primary)", color: "#fff", marginBottom: "16px" }}>
            <HardHat size={24} />
          </div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "28px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Nuevo Proyecto</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginTop: "8px" }}>
            El proyecto se crea en fase <strong>Estudio / Oferta</strong>. Los antecedentes económicos (cubicación, APU, presupuesto) se cargan dentro del proyecto.
          </p>
        </div>

        {/* STEPPER */}
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px", position: "relative" }}>
          <div style={{ position: "absolute", top: "18px", left: "0", right: "0", height: "2px", background: "var(--border-subtle)", zIndex: 0 }} />
          <div style={{ position: "absolute", top: "18px", left: "0", width: `${((step - 1) / (TOTAL_STEPS - 1)) * 100}%`, height: "2px", background: "var(--primary)", zIndex: 0, transition: "width 0.3s ease" }} />
          {steps.map(s => {
            const active = step >= s.num;
            return (
              <div key={s.num} style={{ display: "flex", flexDirection: "column", alignItems: "center", zIndex: 1, gap: "8px" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: active ? "var(--primary)" : "var(--bg-surface)", border: `2px solid ${active ? "var(--primary)" : "var(--border-default)"}`, color: active ? "#fff" : "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.3s ease" }}>
                  {step > s.num ? <Check size={16} /> : s.icon}
                </div>
                <span style={{ fontSize: "10.5px", fontWeight: 600, color: active ? "var(--text-primary)" : "var(--text-muted)", textTransform: "uppercase", textAlign: "center" }}>{s.title}</span>
              </div>
            );
          })}
        </div>

        <form onSubmit={step === TOTAL_STEPS ? handleSubmit : (e) => { e.preventDefault(); handleNext(); }} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "32px", boxShadow: "0 4px 20px rgba(0,0,0,0.02)" }}>

          {step === 1 && (
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Building size={20} color="var(--primary)" /> 1. Identificación del proyecto
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div style={{ gridColumn: "span 2" }}>
                  <label style={labelStyle}>Nombre del Proyecto</label>
                  <input type="text" name="nombre" value={formData.nombre} onChange={handleChange} style={inputStyle} required placeholder="ej. Jardín Infantil Los Naranjitos" />
                </div>
                <div>
                  <label style={labelStyle}>Tipo de Obra</label>
                  <select name="tipo" value={formData.tipo} onChange={handleChange} style={inputStyle} required>
                    <option value="edificacion">Edificación</option>
                    <option value="equipamiento">Equipamiento (jardín, colegio, salud)</option>
                    <option value="casas">Conjunto Habitacional</option>
                    <option value="industrial">Galpón / Industrial</option>
                    <option value="urbanizacion">Urbanización</option>
                    <option value="infraestructura">Infraestructura Pública</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Mandante</label>
                  <input type="text" name="cliente" value={formData.cliente} onChange={handleChange} style={inputStyle} required placeholder="ej. JUNJI / I. Municipalidad" />
                </div>
                <div>
                  <label style={labelStyle}>RUT del Mandante</label>
                  <input type="text" name="mandanteRut" value={formData.mandanteRut} onChange={handleChange} style={inputStyle} placeholder="70.000.000-0" />
                </div>
                <div>
                  <label style={labelStyle}>Comuna</label>
                  <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} style={inputStyle} required />
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label style={labelStyle}>Dirección de la Obra</label>
                  <input type="text" name="direccion" value={formData.direccion} onChange={handleChange} style={inputStyle} required />
                </div>
                <div>
                  <label style={labelStyle}>Región</label>
                  <input type="text" name="region" value={formData.region} onChange={handleChange} style={inputStyle} required />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
                <FileText size={20} color="var(--primary)" /> 2. Condiciones del contrato
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div>
                  <label style={labelStyle}>Modalidad de licitación</label>
                  <select name="modalidadLicitacion" value={formData.modalidadLicitacion} onChange={handleChange} style={inputStyle}>
                    <option value="publica">Pública (Mercado Público)</option>
                    <option value="privada">Privada</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Modalidad de contrato</label>
                  <select name="modalidadContrato" value={formData.modalidadContrato} onChange={handleChange} style={inputStyle}>
                    <option value="suma_alzada">Suma alzada</option>
                    <option value="serie_precios">Serie de precios unitarios</option>
                    <option value="administracion">Administración delegada</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Fecha de inicio (estimada)</label>
                  <input type="date" name="fechaInicio" value={formData.fechaInicio} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Fecha de término (estimada)</label>
                  <input type="date" name="fechaTermino" value={formData.fechaTermino} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Multa por atraso (UF/día o %)</label>
                  <input type="text" name="multaAtraso" value={formData.multaAtraso} onChange={handleChange} style={inputStyle} placeholder="ej. 5 UF/día" />
                </div>
                <div>
                  <label style={labelStyle}>Presupuesto referencial del mandante (opcional)</label>
                  <div style={{ position: "relative" }}>
                    <span style={{ position: "absolute", left: "14px", top: "11px", color: "var(--text-muted)", fontWeight: 600 }}>$</span>
                    <input type="number" name="presupuestoTotal" value={formData.presupuestoTotal || ""} onChange={handleChange} placeholder="Solo si las bases publican un monto" style={{ ...inputStyle, paddingLeft: "30px" }} min="0" />
                  </div>
                </div>
                <p style={notaStyle}>
                  Tu <strong>oferta económica</strong> (costo directo + GG + utilidad + IVA) se calcula dentro del proyecto en <strong>Presupuesto y Costos</strong>; este monto es solo el referencial del mandante para comparar.
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
                <ShieldCheck size={20} color="var(--primary)" /> 3. Antecedentes legales y garantías
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div>
                  <label style={labelStyle}>Inspección Técnica (ITO)</label>
                  <input type="text" name="ito" value={formData.ito} onChange={handleChange} style={inputStyle} placeholder="Empresa / profesional ITO" />
                </div>
                <div>
                  <label style={labelStyle}>Permiso de Edificación (DOM)</label>
                  <input type="text" name="permisoDOM" value={formData.permisoDOM} onChange={handleChange} style={inputStyle} placeholder="N° de permiso (si aplica)" />
                </div>
                <div>
                  <label style={labelStyle}>Garantía de seriedad de la oferta</label>
                  <input type="text" name="garantiaSeriedad" value={formData.garantiaSeriedad} onChange={handleChange} style={inputStyle} placeholder="Monto / vigencia" />
                </div>
                <div>
                  <label style={labelStyle}>Garantía de fiel cumplimiento (%)</label>
                  <input type="text" name="garantiaFielCumplimiento" value={formData.garantiaFielCumplimiento} onChange={handleChange} style={inputStyle} placeholder="ej. 5% del contrato" />
                </div>
                <div>
                  <label style={labelStyle}>Anticipo (%)</label>
                  <input type="text" name="anticipo" value={formData.anticipo} onChange={handleChange} style={inputStyle} placeholder="ej. 15%" />
                </div>
                <p style={notaStyle}>
                  Las boletas de garantía y el contrato se formalizan al <strong>adjudicar</strong> la obra. Aquí registras lo exigido por las bases; los documentos se adjuntan en el expediente del proyecto.
                </p>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "var(--text-primary)", marginBottom: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Users size={20} color="var(--primary)" /> 4. Equipo clave (opcional)
              </h2>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div>
                  <label style={labelStyle}>Administrador de Obra</label>
                  <input type="text" name="administradorObra" value={formData.administradorObra} onChange={handleChange} style={inputStyle} placeholder="Nombre completo" />
                </div>
                <div>
                  <label style={labelStyle}>Jefe de Terreno</label>
                  <input type="text" name="jefeTerreno" value={formData.jefeTerreno} onChange={handleChange} style={inputStyle} placeholder="Nombre completo" />
                </div>
                <p style={notaStyle}>
                  Podrás invitar al resto del equipo (roles owner/editor/lector) desde <strong>Configuración › Usuarios</strong>, y asignar la nómina y subcontratos dentro del proyecto.
                </p>
              </div>
            </div>
          )}

          {/* ACTIONS */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "32px", paddingTop: "24px", borderTop: "1px solid var(--border-subtle)" }}>
            <button type="button" onClick={handlePrev} style={{ display: "flex", alignItems: "center", gap: "8px", background: "transparent", color: "var(--text-primary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "10px 20px", fontSize: "14px", fontWeight: 600, cursor: step === 1 ? "not-allowed" : "pointer", opacity: step === 1 ? 0 : 1, pointerEvents: step === 1 ? "none" : "auto" }}>
              <ArrowLeft size={16} /> Atrás
            </button>
            {step < TOTAL_STEPS ? (
              <button type="submit" style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "14px", fontWeight: 600, cursor: "pointer" }}>
                Continuar <ArrowRight size={16} />
              </button>
            ) : (
              <button type="submit" disabled={saving} style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--status-success, #16A34A)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "10px 24px", fontSize: "14px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Creando..." : "Crear proyecto"} <Check size={16} />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
