"use client";

/**
 * MI PERFIL — la ficha del trabajador.
 *
 * Qué puede cambiar el trabajador: sus datos de contacto, su contacto de
 * emergencia y las enfermedades o alergias que declara. Contrato, previsión y
 * banco los cambia Recursos Humanos (la pantalla lo dice y a quién pedirlo).
 *
 * La firma de los documentos del portal es una firma electrónica SIMPLE
 * (Ley 19.799): identidad por sesión + PIN de 6 dígitos, con registro de quién,
 * qué y cuándo. No exige el certificado de un prestador acreditado, por eso
 * en pantalla nunca se la presenta con un nombre más fuerte que «simple».
 */

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Pencil, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { FirmaSeguraModal } from "@/components/portal/FirmaSeguraModal";
import {
  Aviso,
  Boton,
  BotonActualizar,
  CargandoPagina,
  ErrorCarga,
  Esqueleto,
  Estado,
  FilaDato,
  FilaEnlace,
  Lista,
  PortalPagina,
  Seccion,
  Tarjeta,
  Vacio,
  pesos,
} from "@/components/portal/ui";
import { AreaTexto, CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { fechaLarga } from "@/lib/portal/fechas";
import {
  capitalizar,
  etiquetaEstadoCivil,
  etiquetaJornada,
  etiquetaSalud,
  etiquetaTipoContrato,
} from "@/lib/portal/perfil/formato";
import { validarCambiosPerfil } from "@/lib/portal/perfil/validarPerfil";

interface PerfilDTO {
  pinConfigurado: boolean;
  pinDebeCambiar?: boolean;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo: string | null;
    estado: string;
    tipoContrato: string;
    jornada: string | null;
    fechaIngreso: string | null;
    profesion: string | null;
    fechaNacimiento: string | null;
    nacionalidad: string | null;
    estadoCivil: string | null;
    sexo: string | null;
    genero: string | null;
    emailEmpresa: string | null;
    emailPersonal: string | null;
    telefonoEmpresa: string | null;
    telefonoPersonal: string | null;
    anexo: string | null;
    direccion: string | null;
    comuna: string | null;
    ciudad: string | null;
    contactoEmergencia: {
      nombre?: string;
      telefono?: string;
      parentesco?: string;
    } | null;
    sueldoBase: number | null;
    afp: string | null;
    prevision: string | null;
    planSalud: string | null;
    valorPlanSalud: number | null;
    cargasFamiliares: number;
    alergiasEnfermedades: string | null;
    acercaDe: string | null;
    cuentaDeposito: {
      banco: string;
      tipoCuenta: string;
      numeroCuenta: string;
    } | null;
  };
  empresa: {
    nombre: string;
    rut: string;
    organismo: { clave: string; nombre: string } | null;
    cajaCompensacion: string | null;
  };
}

interface Formulario {
  emailPersonal: string;
  telefonoPersonal: string;
  direccion: string;
  comuna: string;
  ciudad: string;
  contactoNombre: string;
  contactoParentesco: string;
  contactoTelefono: string;
  alergiasEnfermedades: string;
}

function formularioDesde(t: PerfilDTO["trabajador"]): Formulario {
  return {
    emailPersonal: t.emailPersonal ?? "",
    telefonoPersonal: t.telefonoPersonal ?? "",
    direccion: t.direccion ?? "",
    comuna: t.comuna ?? "",
    ciudad: t.ciudad ?? "",
    contactoNombre: t.contactoEmergencia?.nombre ?? "",
    contactoParentesco: t.contactoEmergencia?.parentesco ?? "",
    contactoTelefono: t.contactoEmergencia?.telefono ?? "",
    alergiasEnfermedades: t.alergiasEnfermedades ?? "",
  };
}

export default function PerfilPage() {
  const { cargandoSesion, authFetch, datos, cargando, error, recargar } =
    useCargaPortal<PerfilDTO>(
      "/api/portal/perfil",
      "No se pudo cargar tu perfil.",
    );

  const [modalPin, setModalPin] = useState(false);
  const [pinGuardado, setPinGuardado] = useState(false);
  // Cambiar un PIN existente son dos pasos: primero el actual, luego el nuevo.
  const [pasoPin, setPasoPin] = useState<"actual" | "nuevo">("nuevo");
  const [pinActual, setPinActual] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);

  if (cargandoSesion) return <CargandoPagina />;

  if (!datos) {
    return (
      <PortalPagina
        titulo="Mi perfil"
        volver={{ href: "/portal/mas", etiqueta: "Más" }}
      >
        {error ? (
          <ErrorCarga mensaje={error} onReintentar={() => void recargar()} />
        ) : (
          <Esqueleto filas={4} alto={96} />
        )}
      </PortalPagina>
    );
  }

  const t = datos.trabajador;
  const tienePin = datos.pinConfigurado || pinGuardado;
  const pinCorto = datos.pinDebeCambiar === true && !pinGuardado;
  const cambiar =
    (campo: keyof Formulario) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => (f ? { ...f, [campo]: e.target.value } : f));

  const abrirPin = () => {
    setPinActual(null);
    setPasoPin(tienePin ? "actual" : "nuevo");
    setModalPin(true);
  };

  const guardarPin = async (pin: string) => {
    if (pasoPin === "actual") {
      setPinActual(pin);
      setPasoPin("nuevo");
      return;
    }
    const res = await authFetch("/api/portal/perfil/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, ...(pinActual ? { pinActual } : {}) }),
    });
    const cuerpo = await res.json().catch(() => ({}));
    if (!res.ok) {
      const mensaje = cuerpo?.error ?? "No se pudo guardar el PIN.";
      toast.error(mensaje);
      if (cuerpo?.requierePinActual) {
        setPinActual(null);
        setPasoPin("actual");
      }
      throw new Error(mensaje);
    }
    setPinGuardado(true);
    setModalPin(false);
    toast.success("Tu PIN de firma quedó guardado.");
  };

  const empezarEdicion = () => {
    setForm(formularioDesde(t));
    setErrorForm(null);
    setEditando(true);
  };

  const guardar = async () => {
    if (!form) return;
    const payload = {
      emailPersonal: form.emailPersonal,
      telefonoPersonal: form.telefonoPersonal,
      direccion: form.direccion,
      comuna: form.comuna,
      ciudad: form.ciudad,
      alergiasEnfermedades: form.alergiasEnfermedades,
      contactoEmergencia: {
        nombre: form.contactoNombre,
        parentesco: form.contactoParentesco,
        telefono: form.contactoTelefono,
      },
    };
    const revisado = validarCambiosPerfil(payload);
    if (!revisado.ok) {
      setErrorForm(revisado.error);
      return;
    }
    setGuardando(true);
    setErrorForm(null);
    try {
      const res = await authFetch("/api/portal/perfil", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(revisado.cambios),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(cuerpo?.error ?? "No se pudieron guardar tus datos.");
      toast.success("Guardamos tus datos.");
      setEditando(false);
      await recargar();
    } catch (e) {
      setErrorForm(
        e instanceof TypeError
          ? "Revisa tu conexión e inténtalo de nuevo."
          : e instanceof Error
            ? e.message
            : "No se pudieron guardar tus datos.",
      );
    } finally {
      setGuardando(false);
    }
  };

  const hayContactoEmergencia = Boolean(
    t.contactoEmergencia?.nombre || t.contactoEmergencia?.telefono,
  );
  const cuenta = t.cuentaDeposito;

  return (
    <PortalPagina
      titulo="Mi perfil"
      descripcion={<>Tus datos en {datos.empresa.nombre}.</>}
      volver={{ href: "/portal/mas", etiqueta: "Más" }}
      acciones={
        <BotonActualizar onClick={() => void recargar()} cargando={cargando} />
      }
    >
      <FirmaSeguraModal
        key={pasoPin}
        isOpen={modalPin}
        onClose={() => setModalPin(false)}
        onSuccess={guardarPin}
        title={
          pasoPin === "actual"
            ? "Ingresa tu PIN actual"
            : tienePin
              ? "Elige tu PIN nuevo"
              : "Crea tu PIN de firma"
        }
        subtitle={
          pasoPin === "actual"
            ? "Para cambiarlo, primero confirma que eres tú."
            : "Elige 6 números que recuerdes. Con ellos firmas tus contratos y liquidaciones."
        }
        actionText={pasoPin === "actual" ? "Revisando…" : "Guardando tu PIN…"}
      />

      <Tarjeta>
        <p className="font-display text-[22px] font-bold leading-tight tracking-[-0.01em] text-[var(--pt-text)]">
          {t.nombres} {t.apellidos}
        </p>
        <p className="mt-1 text-[15px] text-[var(--pt-text-soft)]">
          {t.cargo ?? "Sin cargo registrado"}
        </p>
        <p className="mt-2 font-mono text-[13px] text-[var(--pt-text-muted)] pt-num">
          RUT {t.rut}
        </p>
      </Tarjeta>

      <Seccion titulo="Firma con PIN">
        <Tarjeta>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] font-semibold text-[var(--pt-text)]">
              Tu PIN de firma
            </p>
            {pinCorto ? (
              <Estado tono="pendiente">Cambia tu PIN</Estado>
            ) : tienePin ? (
              <Estado tono="ok">PIN activo</Estado>
            ) : (
              <Estado tono="pendiente">Sin PIN</Estado>
            )}
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--pt-text-soft)]">
            Con un PIN de 6 números firmas contratos, anexos y liquidaciones
            desde el celular. Es una firma electrónica simple (Ley 19.799):
            queda registrado quién firmó, qué documento y cuándo. No le des tu
            PIN a nadie.
          </p>
          {pinCorto && (
            <p role="alert" className="mt-2 text-[14px] font-semibold text-[var(--pt-danger)]">
              Tu PIN tiene 4 números. Cámbialo por uno de 6 para volver a firmar.
            </p>
          )}
          <div className="mt-4">
            <Boton
              variante={tienePin && !pinCorto ? "secundario" : "primario"}
              icono={KeyRound}
              onClick={abrirPin}
            >
              {tienePin ? "Cambiar PIN" : "Crear mi PIN"}
            </Boton>
          </div>
        </Tarjeta>
      </Seccion>

      {!editando && (
        <Seccion
          titulo="Contacto"
          accion={
            <Boton
              variante="secundario"
              icono={Pencil}
              onClick={empezarEdicion}
            >
              Editar
            </Boton>
          }
        >
          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato etiqueta="Correo personal" valor={t.emailPersonal} />
              <FilaDato
                etiqueta="Teléfono personal"
                valor={t.telefonoPersonal}
                mono
              />
              <FilaDato etiqueta="Dirección" valor={t.direccion} />
              <FilaDato etiqueta="Comuna" valor={t.comuna} />
              <FilaDato etiqueta="Ciudad" valor={t.ciudad} />
              <FilaDato
                etiqueta="Correo de la empresa"
                valor={t.emailEmpresa}
              />
              <FilaDato
                etiqueta="Teléfono de la empresa"
                valor={t.telefonoEmpresa}
                mono
              />
              {t.anexo && <FilaDato etiqueta="Anexo" valor={t.anexo} mono />}
            </dl>
          </Lista>
        </Seccion>
      )}

      {!editando && (
        <Seccion titulo="Contacto de emergencia">
          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato
                etiqueta="Nombre"
                valor={
                  hayContactoEmergencia ? t.contactoEmergencia?.nombre : null
                }
              />
              <FilaDato
                etiqueta="Parentesco"
                valor={
                  hayContactoEmergencia
                    ? t.contactoEmergencia?.parentesco
                    : null
                }
              />
              <FilaDato
                etiqueta="Teléfono"
                valor={
                  hayContactoEmergencia ? t.contactoEmergencia?.telefono : null
                }
                mono
              />
            </dl>
          </Lista>
          {!hayContactoEmergencia && (
            <p className="text-[14px] text-[var(--pt-text-muted)]">
              Agrega a alguien a quien avisar si te pasa algo. Lo cambias con el
              botón «Editar» de Contacto.
            </p>
          )}
        </Seccion>
      )}

      {!editando && (
        <Seccion titulo="Salud que declaraste">
          <Lista>
            <dl>
              <FilaDato
                etiqueta="Enfermedades o alergias"
                valor={t.alergiasEnfermedades}
                vacio="Ninguna declarada"
              />
            </dl>
          </Lista>
        </Seccion>
      )}

      {editando && form && (
        <Seccion titulo="Editar mis datos">
          <Tarjeta className="flex flex-col gap-4">
            <CampoTexto
              etiqueta="Correo personal"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={form.emailPersonal}
              onChange={cambiar("emailPersonal")}
            />
            <CampoTexto
              etiqueta="Teléfono personal"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+56 9 1234 5678"
              value={form.telefonoPersonal}
              onChange={cambiar("telefonoPersonal")}
            />
            <CampoTexto
              etiqueta="Dirección"
              autoComplete="street-address"
              value={form.direccion}
              onChange={cambiar("direccion")}
            />
            <CampoTexto
              etiqueta="Comuna"
              value={form.comuna}
              onChange={cambiar("comuna")}
            />
            <CampoTexto
              etiqueta="Ciudad"
              value={form.ciudad}
              onChange={cambiar("ciudad")}
            />

            <p className="border-t border-[var(--pt-border-subtle)] pt-4 text-[15px] font-semibold text-[var(--pt-text)]">
              Contacto de emergencia
            </p>
            <CampoTexto
              etiqueta="Nombre"
              value={form.contactoNombre}
              onChange={cambiar("contactoNombre")}
            />
            <CampoTexto
              etiqueta="Parentesco"
              placeholder="Por ejemplo: madre, pareja"
              value={form.contactoParentesco}
              onChange={cambiar("contactoParentesco")}
            />
            <CampoTexto
              etiqueta="Teléfono"
              type="tel"
              inputMode="tel"
              placeholder="+56 9 1234 5678"
              value={form.contactoTelefono}
              onChange={cambiar("contactoTelefono")}
            />

            <AreaTexto
              etiqueta="Enfermedades o alergias"
              ayuda="Por ejemplo: alergia a la penicilina, diabetes, hipertensión. Solo lo que quieras que sepan si hay una emergencia."
              value={form.alergiasEnfermedades}
              onChange={cambiar("alergiasEnfermedades")}
            />

            {errorForm && (
              <Aviso tono="peligro" titulo="No pudimos guardar">
                {errorForm}
              </Aviso>
            )}
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <Boton cargando={guardando} onClick={() => void guardar()}>
                Guardar cambios
              </Boton>
              <Boton
                variante="secundario"
                disabled={guardando}
                onClick={() => setEditando(false)}
              >
                Cancelar
              </Boton>
            </div>
          </Tarjeta>
        </Seccion>
      )}

      <Seccion titulo="Tu trabajo">
        <Lista>
          <dl className="divide-y divide-[var(--pt-border-subtle)]">
            <FilaDato etiqueta="Empresa" valor={datos.empresa.nombre} />
            <FilaDato etiqueta="Cargo" valor={t.cargo} />
            <FilaDato
              etiqueta="Tipo de contrato"
              valor={etiquetaTipoContrato(t.tipoContrato)}
            />
            <FilaDato etiqueta="Jornada" valor={etiquetaJornada(t.jornada)} />
            <FilaDato
              etiqueta="Fecha de ingreso"
              valor={t.fechaIngreso ? fechaLarga(t.fechaIngreso) : null}
            />
            <FilaDato
              etiqueta="Sueldo base"
              valor={t.sueldoBase != null ? pesos(t.sueldoBase) : null}
              mono
            />
          </dl>
        </Lista>
      </Seccion>

      <Seccion titulo="Previsión y salud">
        <Lista>
          <dl className="divide-y divide-[var(--pt-border-subtle)]">
            <FilaDato etiqueta="AFP" valor={capitalizar(t.afp)} />
            <FilaDato etiqueta="Salud" valor={etiquetaSalud(t.prevision)} />
            {t.prevision === "isapre" && (
              <FilaDato
                etiqueta="Plan de Isapre"
                valor={[
                  t.planSalud,
                  t.valorPlanSalud
                    ? `${t.valorPlanSalud.toLocaleString("es-CL")} UF`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            )}
            <FilaDato
              etiqueta="Cargas familiares"
              valor={String(t.cargasFamiliares)}
              mono
            />
            <FilaDato
              etiqueta="Mutual de tu empresa"
              valor={datos.empresa.organismo?.nombre ?? null}
              vacio="Tu empresa no la ha informado"
            />
            {datos.empresa.cajaCompensacion && (
              <FilaDato
                etiqueta="Caja de compensación de tu empresa"
                valor={datos.empresa.cajaCompensacion}
              />
            )}
          </dl>
        </Lista>
        <Lista>
          <FilaEnlace
            href="/portal/accidente"
            icono={ShieldAlert}
            titulo="Qué hacer si te accidentas"
            detalle="Pasos y teléfonos de tu mutual"
          />
        </Lista>
      </Seccion>

      <Seccion titulo="Datos personales">
        <Lista>
          <dl className="divide-y divide-[var(--pt-border-subtle)]">
            <FilaDato etiqueta="Profesión u oficio" valor={t.profesion} />
            <FilaDato
              etiqueta="Fecha de nacimiento"
              valor={t.fechaNacimiento ? fechaLarga(t.fechaNacimiento) : null}
            />
            <FilaDato etiqueta="Nacionalidad" valor={t.nacionalidad} />
            <FilaDato
              etiqueta="Estado civil"
              valor={etiquetaEstadoCivil(t.estadoCivil)}
            />
            <FilaDato etiqueta="Sexo" valor={capitalizar(t.sexo)} />
            <FilaDato etiqueta="Género" valor={capitalizar(t.genero)} />
            {t.acercaDe && (
              <FilaDato
                etiqueta="Nota de Recursos Humanos"
                valor={t.acercaDe}
              />
            )}
          </dl>
        </Lista>
      </Seccion>

      <Seccion titulo="Cuenta donde te pagamos">
        {cuenta ? (
          <Lista>
            <dl className="divide-y divide-[var(--pt-border-subtle)]">
              <FilaDato etiqueta="Banco" valor={capitalizar(cuenta.banco)} />
              <FilaDato
                etiqueta="Tipo de cuenta"
                valor={capitalizar(cuenta.tipoCuenta)}
              />
              <FilaDato
                etiqueta="Número de cuenta"
                valor={cuenta.numeroCuenta}
                mono
              />
            </dl>
          </Lista>
        ) : (
          <Vacio
            titulo="No hay una cuenta registrada"
            texto="Avisa a Recursos Humanos para registrar tu cuenta y recibir tu pago por transferencia."
          />
        )}
      </Seccion>

      <Aviso titulo="¿Hay un dato incorrecto?">
        El contrato, la previsión y la cuenta bancaria los cambia Recursos
        Humanos. Avísales, o pide la corrección formal en{" "}
        <Link
          href="/portal/derechos-arcop"
          className="font-semibold text-[var(--pt-text)] underline underline-offset-4"
        >
          Mis derechos
        </Link>
        .
      </Aviso>
    </PortalPagina>
  );
}
