"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  organizacionRepository,
  CAMPOS_PERFIL_EMPRESA,
} from "@/lib/repositories/OrganizacionRepository";
import { Save, Building2, User, MapPin, Phone, Globe, Loader2, Lock, ShieldCheck, ImageUp, Trash2, FileText, TriangleAlert } from "lucide-react";
import { prepararLogoParaDocumentos, ErrorLogo } from "@/lib/utils/logoEmpresa";
import { registrarEmpresaDocumentos } from "@/lib/pdf/marca/empresaActual";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { validarRUT } from "@/lib/security/rut";
import { formatearRut } from "@/lib/utils";
import { normalizarRut } from "@/lib/rut";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import {
  CAJAS_COMPENSACION,
  ORGANISMOS_LEY_16744,
  porcentajeAFraccion,
} from "@/lib/domain/hr/parametrosLiquidacion";
import { TASA_MUTUAL_ADICIONAL_TOPE } from "@/lib/domain/hr/previredIndicadores";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { B2BButton } from "@/components/b2b/B2BButton";
import { resolverDestinatarioRrhh } from "@/lib/services/email/destinatarioRrhh";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Solo http(s): el logo/sitio se pintan en PDFs y enlaces, no se acepta javascript: ni data:. */
function esUrlHttp(valor: string): boolean {
  try {
    const u = new URL(valor);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Devuelve el primer error de validación del perfil, o null si está correcto. */
function validarPerfil(d: EmpresaPerfil): string | null {
  if (!d.razonSocial.trim()) return "La razón social es obligatoria.";
  if (!validarRUT(d.rut)) return "El RUT de la empresa no es válido (revisa el dígito verificador).";
  // El SII codifica la actividad económica en 6 dígitos (F29 / DTE).
  if (d.codigoActividadSII.trim() && !/^\d{6}$/.test(d.codigoActividadSII.trim())) {
    return "El código de actividad económica del SII debe tener 6 dígitos.";
  }
  if (d.email.trim() && !EMAIL_REGEX.test(d.email.trim())) return "El correo comercial no es válido.";
  if (d.emailRrhh.trim() && !EMAIL_REGEX.test(d.emailRrhh.trim())) return "El correo de RR.HH. no es válido.";
  if (d.website.trim() && !esUrlHttp(d.website.trim())) return "El sitio web debe comenzar con http:// o https://.";
  if (d.logo.trim() && !esUrlHttp(d.logo.trim())) return "La URL del logo debe comenzar con http:// o https://.";
  if (d.rutRepresentanteLegal.trim() && !validarRUT(d.rutRepresentanteLegal)) {
    return "El RUT del representante legal no es válido (revisa el dígito verificador).";
  }
  if (d.tasaCotizacionAdicional.trim()) {
    const f = porcentajeAFraccion(d.tasaCotizacionAdicional);
    if (f === null || f < 0 || f > TASA_MUTUAL_ADICIONAL_TOPE) {
      return `La cotización adicional diferenciada debe estar entre 0% y ${(TASA_MUTUAL_ADICIONAL_TOPE * 100).toLocaleString("es-CL")}% (DS 67).`;
    }
  }
  return null;
}

interface EmpresaPerfil {
  razonSocial: string;
  rut: string;
  giro: string;
  codigoActividadSII: string;
  direccion: string;
  comuna: string;
  region: string;
  telefono: string;
  email: string;
  /** Destino de los avisos de vencimientos y plazos legales de RR.HH. */
  emailRrhh: string;
  website: string;
  logo: string;
  /** Logo procesado (PNG base64) que aparece en todos los documentos exportables. */
  logoDocumento: string;
  representanteLegal: string;
  cargoRL: string;
  rutRepresentanteLegal: string;
  organismoLey16744: string;
  tasaCotizacionAdicional: string;
  cajaCompensacion: string;
}

const defaultPerfil: EmpresaPerfil = {
  razonSocial: "",
  rut: "",
  giro: "",
  codigoActividadSII: "",
  direccion: "",
  comuna: "",
  region: "",
  telefono: "",
  email: "",
  emailRrhh: "",
  website: "",
  logo: "",
  logoDocumento: "",
  representanteLegal: "",
  cargoRL: "",
  rutRepresentanteLegal: "",
  organismoLey16744: "",
  tasaCotizacionAdicional: "",
  cajaCompensacion: "",
};

export default function EmpresaPerfilPage() {
  const { user, sesion } = useAuth();
  const [data, setData] = useState<EmpresaPerfil>(defaultPerfil);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Otro correo de la organización que sirve de destino si falta el de RR.HH.
  // (contacto o administrador); no se edita en esta pantalla.
  const [hayOtroCorreo, setHayOtroCorreo] = useState(false);
  // Último correo de RR.HH. que está guardado en la organización: solo se llama a
  // la API de contactos cuando el usuario lo cambió.
  const [emailRrhhGuardado, setEmailRrhhGuardado] = useState("");
  // RUT guardado y su estado de verificación (30-dic-2026): el RUT se cambia por
  // el servidor (`/api/org/rut`) porque es único entre empresas.
  const [rutGuardado, setRutGuardado] = useState("");
  const [rutEnRevision, setRutEnRevision] = useState(false);
  const [rutTomado, setRutTomado] = useState(false);
  const [reclamando, setReclamando] = useState(false);

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? orgId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  // Las Firestore Rules dejan escribir la organización solo a owner/editor; además
  // el perfil corporativo es del área de administración (mismo criterio que el
  // menú "Empresa"). Quien no puede escribir ve el perfil en solo lectura en vez
  // de un formulario que falla recién al guardar.
  const rolApp = sesion?.rolAplicacion;
  const puedeEditar =
    (sesion?.rolTenancy === "owner" || sesion?.rolTenancy === "editor") &&
    !!rolApp &&
    (PERMISSIONS.empresa as string[]).includes(rolApp);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const perfil = await organizacionRepository.getPerfil(claveCarga);
        if (!cancelado && perfil) {
          // Solo los campos del perfil: el resto del documento (members, plan…)
          // no es de esta pantalla y no debe viajar de vuelta al guardar.
          const next: EmpresaPerfil = { ...defaultPerfil };
          for (const campo of CAMPOS_PERFIL_EMPRESA) {
            const v = perfil[campo];
            if (typeof v === "string") next[campo] = v;
          }
          setData(next);
          setEmailRrhhGuardado(next.emailRrhh.trim());
          setRutGuardado(next.rut);
          setRutEnRevision(
            (perfil.rutVerificacion as { estado?: string } | undefined)?.estado === "en_revision",
          );
          setHayOtroCorreo(
            resolverDestinatarioRrhh({ emailContacto: perfil.emailContacto, emailAdmin: perfil.emailAdmin }) !== null,
          );
        }
      } catch (error) {
        console.error("Error cargando perfil", error);
        if (!cancelado) {
          toast.error("Error al cargar el perfil de la empresa.");
        }
      } finally {
        if (!cancelado) {
          setCargadoPara(claveCarga);
        }
      }
    };

    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setData({ ...data, [e.target.name]: e.target.value });
  };

  const reclamarRut = async () => {
    setReclamando(true);
    try {
      const res = await authFetch("/api/org/rut", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rut: data.rut }),
      });
      if (!res.ok) {
        toast.error(await mensajeDeError(res, "No se pudo enviar el reclamo. Intenta de nuevo."));
        return;
      }
      setRutTomado(false);
      setRutEnRevision(true);
      setRutGuardado(data.rut);
      toast.success("Reclamo enviado. Te escribiremos a tu correo para pedirte el documento del SII.");
    } finally {
      setReclamando(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !puedeEditar) return;

    const errorValidacion = validarPerfil(data);
    if (errorValidacion) {
      toast.error(errorValidacion);
      return;
    }

    setSaving(true);
    try {
      const limpio: EmpresaPerfil = {
        ...data,
        rut: formatearRut(data.rut),
        rutRepresentanteLegal: data.rutRepresentanteLegal.trim() ? formatearRut(data.rutRepresentanteLegal) : "",
      };
      await organizacionRepository.updatePerfil(sesion.organizationId, limpio);

      // El RUT va por el servidor: es único entre empresas y su reclamo se
      // traspasa en la misma transacción.
      if (normalizarRut(limpio.rut) !== normalizarRut(rutGuardado)) {
        const resRut = await authFetch("/api/org/rut", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rut: limpio.rut }),
        });
        if (!resRut.ok) {
          const cuerpo = (await resRut.clone().json().catch(() => ({}))) as { codigo?: string };
          if (resRut.status === 409 && cuerpo.codigo === "RUT_DUPLICADO") {
            setRutTomado(true);
            toast.error("El perfil se guardó, pero ese RUT ya lo tiene otra empresa. Puedes reclamarlo abajo.");
          } else {
            const motivo = await mensajeDeError(resRut, "Intenta de nuevo en unos minutos.");
            toast.error(`El perfil se guardó, pero no se pudo cambiar el RUT: ${motivo}`);
          }
          setData({ ...limpio, rut: limpio.rut });
          return;
        }
        setRutGuardado(limpio.rut);
        setRutTomado(false);
      }

      // El correo de RR.HH. recibe denuncias Ley Karin y solicitudes ARCOP: se
      // guarda por el servidor (solo administración/RR.HH. y con registro), no
      // directo en Firestore.
      const emailRrhhNuevo = limpio.emailRrhh.trim();
      if (emailRrhhNuevo !== emailRrhhGuardado) {
        const res = await authFetch("/api/org/contactos", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailRrhh: emailRrhhNuevo }),
        });
        if (!res.ok) {
          const motivo = await mensajeDeError(res, "Intenta de nuevo en unos minutos.");
          setData(limpio);
          toast.error(`El perfil se guardó, pero no se pudo cambiar el correo de RR.HH.: ${motivo}`);
          return;
        }
        setEmailRrhhGuardado(emailRrhhNuevo);
      }

      setData(limpio);
      toast.success("Perfil actualizado exitosamente");
    } catch (error) {
      console.error("Error guardando perfil", error);
      toast.error("Error al actualizar el perfil.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-[var(--text-muted)]" size={32} />
      </div>
    );
  }

  const labelClass = "block mb-2 text-[11px] font-extrabold uppercase tracking-[0.05em] text-[var(--text-secondary)]";

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <EncabezadoPagina
        seccion="Empresa"
        icono={Building2}
        titulo="Perfil de empresa"
        descripcion="Administra la información corporativa principal de tu organización."
      />

      {!puedeEditar && (
        <div
          role="note"
          className="mb-6 flex max-w-4xl items-center gap-2 p-3 border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-secondary)] rounded-lg"
        >
          <Lock size={14} className="shrink-0" aria-hidden />
          Solo un administrador de la organización puede modificar el perfil de empresa.
        </div>
      )}

      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={handleSave}
        className="max-w-4xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
      >
        <fieldset disabled={!puedeEditar || saving} className="contents">
        {/* Identificación Corporativa */}
        <div className="p-5 @md:p-8 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 mb-6 @md:mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] rounded-xl text-[var(--status-info)]">
              <Building2 size={22} strokeWidth={2.5} aria-hidden />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Identificación Corporativa
            </h2>
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label htmlFor="empresa-razonSocial" className={labelClass}>Razón Social</label>
              <Input
                id="empresa-razonSocial"
                name="razonSocial"
                value={data.razonSocial}
                onChange={handleChange}
                required
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-rut" className={labelClass}>RUT Empresa</label>
              <Input
                id="empresa-rut"
                name="rut"
                value={data.rut}
                onChange={handleChange}
                placeholder="ej. 76.123.456-7"
                required
                onBlur={() => setData((d) => ({ ...d, rut: d.rut ? formatearRut(d.rut) : d.rut }))}
                disabled={rutEnRevision}
                className="h-10 text-[13px] font-medium"
              />
              {rutEnRevision && (
                <p className="mt-1.5 text-[12px]" style={{ color: "var(--status-warning)" }}>
                  En revisión: otra empresa tenía este RUT registrado. Te escribiremos a tu correo para confirmarlo.
                </p>
              )}
              {rutTomado && !rutEnRevision && (
                <div className="mt-2 text-[12px]" style={{ color: "var(--text-secondary)" }}>
                  <p>Ese RUT ya lo tiene otra empresa en OBRA PRO. Si es el de tu empresa, reclámalo y te pediremos un documento del SII.</p>
                  <B2BButton
                    type="button"
                    variant="outline"
                    tamano="sm"
                    className="mt-2"
                    disabled={reclamando}
                    onClick={() => void reclamarRut()}
                  >
                    Reclamar el RUT
                  </B2BButton>
                </div>
              )}
            </div>
            <div className="@xl:col-span-2">
              <label htmlFor="empresa-giro" className={labelClass}>Giro o Actividad Económica</label>
              <Input
                id="empresa-giro"
                name="giro"
                value={data.giro}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div className="@xl:col-span-2">
              <label htmlFor="empresa-codigoActividadSII" className={labelClass}>Código Actividad Económica (SII)</label>
              <Input
                id="empresa-codigoActividadSII"
                name="codigoActividadSII"
                value={data.codigoActividadSII}
                onChange={handleChange}
                placeholder="ej. 410000"
                inputMode="numeric"
                maxLength={6}
                className="h-10 text-[13px] font-medium"
              />
              <p className="mt-2 text-[11.5px] text-[var(--text-muted)] font-medium">
                Default para todas las obras. Cada obra puede tener el suyo propio en su ficha de proyecto.
              </p>
            </div>
          </div>
        </div>

        {/* Logo para documentos */}
        <LogoDocumentos
          valor={data.logoDocumento}
          puedeEditar={puedeEditar}
          onGuardar={async (nuevo) => {
            if (!sesion?.organizationId) return;
            await organizacionRepository.updatePerfil(sesion.organizationId, { logoDocumento: nuevo });
            setData((d) => ({ ...d, logoDocumento: nuevo }));
            // Los PDF del navegador toman el logo nuevo sin recargar la página.
            registrarEmpresaDocumentos(empresaDocumentoDesdeOrganizacion({ ...data, logoDocumento: nuevo }));
          }}
        />

        {/* Localización y Contacto */}
        <div className="p-5 @md:p-8 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 mb-6 @md:mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-xl text-[var(--status-success)]">
              <MapPin size={22} strokeWidth={2.5} aria-hidden />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Localización y Contacto
            </h2>
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-x-8 gap-y-6">
            <div className="@xl:col-span-2 @4xl:col-span-3">
              <label htmlFor="empresa-direccion" className={labelClass}>Dirección Casa Matriz</label>
              <Input
                id="empresa-direccion"
                name="direccion"
                value={data.direccion}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-comuna" className={labelClass}>Comuna</label>
              <Input
                id="empresa-comuna"
                name="comuna"
                value={data.comuna}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-region" className={labelClass}>Región</label>
              <Input
                id="empresa-region"
                name="region"
                value={data.region}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-telefono" className={labelClass}>Teléfono Principal</label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
                <Input
                  id="empresa-telefono"
                  name="telefono"
                  type="tel"
                  value={data.telefono}
                  onChange={handleChange}
                  className="h-10 pl-9 text-[13px] font-medium"
                />
              </div>
            </div>
            <div className="@xl:col-span-2 @4xl:col-span-3 grid grid-cols-1 @xl:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <label htmlFor="empresa-email" className={labelClass}>Correo Electrónico Comercial</label>
                <Input
                  id="empresa-email"
                  name="email"
                  type="email"
                  value={data.email}
                  onChange={handleChange}
                  className="h-10 text-[13px] font-medium"
                />
              </div>
              <div className="@xl:col-span-2">
                <label htmlFor="empresa-emailRrhh" className={labelClass}>Correo de RR.HH.</label>
                <Input
                  id="empresa-emailRrhh"
                  name="emailRrhh"
                  type="email"
                  value={data.emailRrhh}
                  onChange={handleChange}
                  aria-describedby="empresa-emailRrhh-ayuda"
                  className="h-10 text-[13px] font-medium"
                />
                <p id="empresa-emailRrhh-ayuda" className="mt-2 text-[11.5px] text-[var(--text-muted)] font-medium">
                  Aquí llegan los avisos de contratos y documentos por vencer y de plazos legales.
                </p>
                {!data.emailRrhh.trim() && (
                  <div
                    role="note"
                    className="mt-3 flex items-start gap-2 p-3 border border-[var(--status-warning)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-primary)]"
                  >
                    <TriangleAlert size={14} className="mt-0.5 shrink-0 text-[var(--status-warning)]" aria-hidden />
                    {hayOtroCorreo
                      ? "No hay correo de RR.HH. cargado: los avisos de vencimientos se enviarán a otro correo de la organización. Cárgalo aquí."
                      : "No hay correo de RR.HH. cargado: los avisos de vencimientos se enviarán al administrador. Cárgalo aquí."}
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="empresa-website" className={labelClass}>Sitio Web</label>
                <div className="relative">
                  <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
                  <Input
                    id="empresa-website"
                    name="website"
                    type="url"
                    value={data.website}
                    onChange={handleChange}
                    placeholder="https://"
                    className="h-10 pl-9 text-[13px] font-medium"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Representante Legal */}
        <div className="p-5 @md:p-8">
          <div className="flex items-center gap-3 mb-6 @md:mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] rounded-xl text-[var(--status-warning)]">
              <User size={22} strokeWidth={2.5} aria-hidden />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Representante Legal
            </h2>
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label htmlFor="empresa-representanteLegal" className={labelClass}>Nombre Completo</label>
              <Input
                id="empresa-representanteLegal"
                name="representanteLegal"
                value={data.representanteLegal}
                onChange={handleChange}
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-rutRepresentanteLegal" className={labelClass}>RUT Representante Legal</label>
              <Input
                id="empresa-rutRepresentanteLegal"
                name="rutRepresentanteLegal"
                value={data.rutRepresentanteLegal}
                onChange={handleChange}
                placeholder="ej. 12.345.678-9"
                onBlur={() =>
                  setData((d) => ({
                    ...d,
                    rutRepresentanteLegal: d.rutRepresentanteLegal ? formatearRut(d.rutRepresentanteLegal) : d.rutRepresentanteLegal,
                  }))
                }
                className="h-10 text-[13px] font-medium"
              />
            </div>
            <div>
              <label htmlFor="empresa-cargoRL" className={labelClass}>Cargo</label>
              <Input
                id="empresa-cargoRL"
                name="cargoRL"
                value={data.cargoRL}
                onChange={handleChange}
                placeholder="ej. Gerente General"
                className="h-10 text-[13px] font-medium"
              />
            </div>
          </div>
          <p className="mt-4 text-[11.5px] text-[var(--text-muted)] font-medium">
            Nombre y RUT de quien firma por la empresa aparecen en contratos, anexos y finiquitos (Art. 10 N°1 del Código del Trabajo).
          </p>
        </div>

        {/* Seguridad social del empleador */}
        <div className="p-5 @md:p-8 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 mb-6 @md:mb-8">
            <div className="p-2.5 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] rounded-xl text-[var(--primary)]">
              <ShieldCheck size={22} strokeWidth={2.5} aria-hidden />
            </div>
            <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">
              Seguridad Social del Empleador
            </h2>
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <label htmlFor="organismoLey16744" className={labelClass}>Organismo administrador Ley 16.744</label>
              <select
                id="organismoLey16744"
                name="organismoLey16744"
                value={data.organismoLey16744}
                onChange={handleChange}
                className="h-10 w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)]"
              >
                <option value="">Sin informar</option>
                {ORGANISMOS_LEY_16744.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.etiqueta}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tasaCotizacionAdicional" className={labelClass}>Cotización adicional diferenciada (%)</label>
              <Input
                id="tasaCotizacionAdicional"
                name="tasaCotizacionAdicional"
                value={data.tasaCotizacionAdicional}
                onChange={handleChange}
                inputMode="decimal"
                placeholder="ej. 1,70"
                className="h-10 text-[13px] font-medium"
              />
              <p className="mt-2 text-[11.5px] text-[var(--text-muted)] font-medium">
                La que fija tu mutualidad o el ISL en su resolución (DS 67). Se suma a la básica de 0,93%. Sin dato, las liquidaciones usan un referencial de construcción.
              </p>
            </div>
            <div className="@xl:col-span-2">
              <label htmlFor="cajaCompensacion" className={labelClass}>Caja de Compensación (CCAF)</label>
              <select
                id="cajaCompensacion"
                name="cajaCompensacion"
                value={data.cajaCompensacion}
                onChange={handleChange}
                className="h-10 w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)]"
              >
                <option value="">No afiliada</option>
                {CAJAS_COMPENSACION.map((c) => (
                  <option key={c.valor} value={c.valor}>{c.etiqueta}</option>
                ))}
              </select>
              <p className="mt-2 text-[11.5px] text-[var(--text-muted)] font-medium">
                Con caja, el 4,2% del 7% de salud de los trabajadores Fonasa se entera a la CCAF en Previred (y el 2,8% a Fonasa). No es un costo adicional para la empresa.
              </p>
            </div>
          </div>
        </div>

        </fieldset>

        <div className="px-5 @md:px-8 py-5 bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] flex flex-wrap justify-end gap-2">
          <B2BButton
            type="submit"
            disabled={saving || !puedeEditar}
            tamano="lg" className="flex"
          >
            {saving ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Save size={18} strokeWidth={2.5} />
            )}
            {saving ? "Guardando..." : "Guardar Cambios"}
          </B2BButton>
        </div>
      </motion.form>
    </div>
  );
}

/**
 * Logo de la empresa para los documentos. Se sube una vez y aparece solo en
 * todo lo que se exporta: liquidaciones, contratos, finiquitos, comprobantes,
 * certificados, reportes, memorias y presupuestos. Se guarda al instante
 * (no espera al botón "Guardar cambios") porque el archivo ya fue procesado.
 */
function LogoDocumentos({
  valor,
  puedeEditar,
  onGuardar,
}: {
  valor: string;
  puedeEditar: boolean;
  onGuardar: (nuevo: string) => Promise<void>;
}) {
  const [procesando, setProcesando] = useState(false);
  const inputId = "logo-documentos-archivo";

  const subir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setProcesando(true);
    try {
      const png = await prepararLogoParaDocumentos(archivo);
      await onGuardar(png);
      toast.success("Logo guardado. Ya aparece en todos los documentos que exportes.");
    } catch (error) {
      toast.error(error instanceof ErrorLogo ? error.message : "No se pudo guardar el logo. Inténtalo de nuevo.");
    } finally {
      setProcesando(false);
    }
  };

  const quitar = async () => {
    setProcesando(true);
    try {
      await onGuardar("");
      toast.success("Logo eliminado de los documentos.");
    } catch {
      toast.error("No se pudo quitar el logo.");
    } finally {
      setProcesando(false);
    }
  };

  const bloqueado = !puedeEditar || procesando;

  return (
    <div className="p-5 @md:p-8 border-b border-[var(--border-subtle)]">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] rounded-xl text-[var(--primary)]">
          <FileText size={22} strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-black tracking-tight text-[var(--text-primary)]">Logo para documentos</h2>
          <p className="text-[12.5px] text-[var(--text-secondary)] font-medium">
            Aparece automáticamente en liquidaciones, contratos, finiquitos, certificados, reportes y memorias.
          </p>
        </div>
      </div>

      <div className="flex flex-col @xl:flex-row gap-5 @xl:items-center">
        {/* Fondo blanco fijo a propósito: es como se verá impreso en el documento. */}
        <div className="flex h-28 w-full @xl:w-72 shrink-0 items-center justify-center border border-dashed border-[var(--border-default)] rounded-xl p-4 bg-[#FFFFFF]">
          {valor ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL local, no pasa por el optimizador
            <img src={valor} alt="Logo de la empresa" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-[12px] font-medium text-[#55554F] text-center">
              Sin logo: los documentos muestran el nombre de la empresa
            </span>
          )}
        </div>
        <div className="flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap gap-2">
            <label
              htmlFor={inputId}
              aria-disabled={bloqueado}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] ${
                bloqueado ? "opacity-50 pointer-events-none" : "cursor-pointer hover:opacity-90"
              }`}
            >
              {procesando ? <Loader2 size={16} className="animate-spin" /> : <ImageUp size={16} />}
              {valor ? "Cambiar logo" : "Subir logo"}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
              disabled={bloqueado}
              onChange={(e) => {
                void subir(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {valor ? (
              <button
                type="button"
                onClick={() => void quitar()}
                disabled={bloqueado}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--status-error)] disabled:opacity-50"
              >
                <Trash2 size={16} /> Quitar
              </button>
            ) : null}
          </div>
          <p className="text-[11.5px] text-[var(--text-muted)] font-medium">
            PNG, JPG, WEBP o SVG de hasta 5 MB. Se recortan los bordes vacíos y el tamaño se ajusta solo. Recomendado: logo horizontal
            sobre fondo transparente.
          </p>
        </div>
      </div>
    </div>
  );
}
