"use client";

/**
 * Lo que ve la persona al escanear el QR: lee, se identifica con su RUT, acepta
 * y firma con el dedo. Sin cuenta y sin instalar nada. También puede dejar
 * escrito que no quiere firmar.
 */
import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Eraser, FileText, PenLine } from "lucide-react";
import { Aviso, Boton, BotonEnlace, Esqueleto, Lista, PortalPagina, Seccion, Tarjeta } from "@/components/portal/ui";
import { AreaTexto, CampoTexto } from "@/components/portal/perfil/CampoTexto";
import type { Trazo } from "@/lib/domain/prevencion/firma/reglas";
import { ETIQUETA_TIPO_SESION, type ClaseRegistro, type TipoSesionFirma } from "@/lib/domain/prevencion/firma/tipos";
import { formatFechaCL, formatFechaHoraChile } from "@/lib/formato";
import { esRutValido, formatearRut } from "@/lib/rut";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { PadFirma } from "./PadFirma";

interface Registro {
  tipo: TipoSesionFirma;
  titulo: string;
  contenido: string;
  relator: string;
  lugar: string;
  fecha: string;
  duracionMin: number;
  obra: string;
  documento: { nombre: string } | null;
  epp: { nombre: string; unidad: string; cantidad: number }[];
  consentimiento: string;
}

type Paso = "leer" | "firmar" | "negativa" | "yaFirmo" | "listo";
interface Persona { enLista: boolean; nombre: string | null; firmoEn: string | null }
interface Listo { clase: ClaseRegistro; nombre: string; en: string | null }

const SIN_RED = "No se pudo completar. Inténtalo de nuevo.";

class ErrorEnvio extends Error {
  constructor(mensaje: string, readonly status: number) {
    super(mensaje);
  }
}

const REINTENTOS = 5;
const LIMITE_MS = 25_000;

/**
 * Toda la cuadrilla sale a internet por la misma red y el servidor limita las
 * solicitudes por red. Si toca esperar, se espera y se reintenta solo.
 */
async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let res: Response;
  for (let intento = 0; ; intento++) {
    try {
      res = await fetch(ruta, {
        signal: AbortSignal.timeout(LIMITE_MS),
        ...(cuerpo === undefined
          ? { cache: "no-store" as const }
          : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
      });
    } catch {
      throw new ErrorEnvio("No hay conexión. Lo que escribiste sigue aquí: inténtalo de nuevo cuando tengas señal.", 0);
    }
    if (res.status !== 429 || intento >= REINTENTOS) break;
    // Al azar entre 5 y 15 s, para que no vuelvan todos juntos.
    await new Promise((r) => setTimeout(r, 5000 + Math.random() * 10_000));
  }
  if (res.status === 429) throw new ErrorEnvio("Hay mucha gente firmando a la vez. Espera un minuto e inténtalo de nuevo.", 429);
  const datos = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ErrorEnvio(datos.error ?? "No se pudo completar. Inténtalo de nuevo.", res.status);
  return datos;
}

const Casilla = ({ marcada, onCambio, children }: { marcada: boolean; onCambio: (v: boolean) => void; children: React.ReactNode }) => (
  <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2 text-[15px] leading-snug text-[var(--pt-text)]">
    <input type="checkbox" checked={marcada} onChange={(e) => onCambio(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--pt-ink)]" />
    <span className="min-w-0">{children}</span>
  </label>
);

export function FlujoFirma({ token }: { token: string }) {
  const base = `/api/firma/${encodeURIComponent(token)}`;
  const [registro, setRegistro] = useState<Registro | null>(null);
  const [sinAcceso, setSinAcceso] = useState<string | null>(null);
  const [paso, setPaso] = useState<Paso>("leer");
  const [leyo, setLeyo] = useState(false);
  const [rut, setRut] = useState("");
  const [persona, setPersona] = useState<Persona | null>(null);
  const [nombre, setNombre] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [correo, setCorreo] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [trazo, setTrazo] = useState<Trazo>([]);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [sinRespuesta, setSinRespuesta] = useState(false);
  const [listo, setListo] = useState<Listo | null>(null);

  const cargar = useCallback(
    () =>
      pedir<Registro>(base).then(
        (r) => { setRegistro(r); setSinAcceso(null); },
        (e: unknown) => setSinAcceso(mensajeErrorUsuario(e, SIN_RED)),
      ),
    [base],
  );
  useEffect(() => { void cargar(); }, [cargar]);

  const intentar = async (hacer: () => Promise<void>) => {
    setError(null);
    setEnviando(true);
    try {
      await hacer();
    } catch (e) {
      const err = e as ErrorEnvio;
      // Se cortó la señal justo al enviar y la firma sí había llegado.
      if (err.status === 409 && sinRespuesta) {
        setListo({ clase: paso === "negativa" ? "negativa" : paso === "yaFirmo" ? "desconoce" : "firma", nombre: persona?.nombre ?? nombre, en: null });
        setPaso("listo");
      } else if (err.status === 410) setSinAcceso(mensajeErrorUsuario(err, SIN_RED));
      else setError(mensajeErrorUsuario(err, SIN_RED));
      setSinRespuesta(err.status === 0);
    } finally {
      setEnviando(false);
    }
  };

  const continuar = () => {
    if (!leyo) return setError("Marca que leíste el contenido, o pide que te lo expliquen.");
    if (!esRutValido(rut)) return setError("Ese RUT no es válido. Revisa el número y el dígito verificador.");
    void intentar(async () => {
      const p = await pedir<Persona>(`${base}/identificar`, { rut });
      setPersona(p);
      setPaso(p.firmoEn ? "yaFirmo" : "firmar");
    });
  };

  const quien = { rut, nombre: persona?.nombre ?? nombre, empresa };
  const enviar = (cuerpo: Record<string, unknown>) =>
    void intentar(async () => {
      const r = await pedir<Listo>(base, { ...quien, ...cuerpo });
      setListo(r);
      setPaso("listo");
    });
  const faltaNombre = !persona?.enLista && nombre.trim().length < 3;
  const firmar = () => {
    if (faltaNombre) return setError("Escribe tu nombre completo.");
    if (!acepta) return setError("Para firmar tienes que aceptar la firma electrónica.");
    if (trazo.length === 0) return setError("Firma con el dedo dentro del recuadro.");
    enviar({ correo, leyo, acepta, trazo });
  };

  /** El mismo teléfono pasa de mano en mano: no queda nada de la persona anterior. */
  const otraPersona = () => {
    setLeyo(false); setRut(""); setPersona(null); setNombre(""); setEmpresa(""); setCorreo("");
    setAcepta(false); setTrazo([]); setMotivo(""); setError(null); setSinRespuesta(false); setListo(null);
    setPaso("leer");
    void cargar();
  };

  if (sinAcceso) {
    return (
      <PortalPagina titulo="No se puede firmar">
        <Aviso tono="alerta" titulo={sinAcceso} accion={<Boton variante="secundario" onClick={() => void cargar()}>Reintentar</Boton>} />
      </PortalPagina>
    );
  }
  if (!registro) return <PortalPagina titulo="Abriendo el registro"><Esqueleto filas={3} alto={72} /></PortalPagina>;

  const aviso = error && <div role="alert"><Aviso tono="peligro" titulo={error} /></div>;
  const descripcion = `${ETIQUETA_TIPO_SESION[registro.tipo]} · ${registro.obra}`;

  if (paso === "listo" && listo) {
    return (
      <PortalPagina titulo={{ firma: "Firma registrada", negativa: "Quedó registrado que no firmaste", desconoce: "Quedó registrado que esa firma no es tuya" }[listo.clase]} descripcion={registro.titulo}>
        <Aviso tono="ok" titulo={listo.nombre}>
          {listo.en ? `El ${formatFechaHoraChile(listo.en)}, hora del servidor. ` : "Tu envío anterior sí había llegado. "}
          {listo.clase === "desconoce"
            ? "Avísale también a quien dicta la actividad."
            : persona?.enLista && "Si tu empresa tiene tu correo, o lo escribiste recién, te llegará una copia cuando se cierre el registro."}
        </Aviso>
        <Boton variante="secundario" onClick={otraPersona} completo>Firma otra persona en este teléfono</Boton>
      </PortalPagina>
    );
  }

  if (paso === "yaFirmo" && persona?.firmoEn) {
    return (
      <PortalPagina titulo="Ya hay una firma con tu RUT" descripcion={registro.titulo}>
        <Aviso titulo={`Se firmó el ${formatFechaHoraChile(persona.firmoEn)}`}>Si fuiste tú, no tienes que hacer nada más.</Aviso>
        {aviso}
        <Boton variante="secundario" onClick={otraPersona} completo>Fui yo</Boton>
        <Boton variante="peligro" onClick={() => enviar({ desconoce: true })} cargando={enviando} completo>Esa firma no es mía</Boton>
      </PortalPagina>
    );
  }

  if (paso === "leer") {
    return (
      <PortalPagina titulo={registro.titulo} descripcion={descripcion}>
        <p className="text-[14px] text-[var(--pt-text-soft)]">
          {[formatFechaCL(registro.fecha), registro.lugar, `Dicta: ${registro.relator}`, registro.duracionMin ? `${registro.duracionMin} min` : ""].filter(Boolean).join(" · ")}
        </p>
        {registro.contenido && (
          <Tarjeta><p className="whitespace-pre-line break-words text-[16px] leading-relaxed text-[var(--pt-text)]">{registro.contenido}</p></Tarjeta>
        )}
        {registro.documento && (
          <BotonEnlace href={`${base}/documento`} externo variante="secundario" icono={FileText} completo>Leer {registro.documento.nombre}</BotonEnlace>
        )}
        {registro.epp.length > 0 && (
          <Seccion titulo="Recibes">
            <Lista>
              {registro.epp.map((e) => (
                <p key={e.nombre} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                  <span className="min-w-0 break-words">{e.nombre}</span>
                  <strong className="shrink-0">{String(e.cantidad).replace(".", ",")} {e.unidad}</strong>
                </p>
              ))}
            </Lista>
          </Seccion>
        )}
        <Seccion titulo="Identifícate">
          <CampoTexto
            etiqueta="Tu RUT" placeholder="12.345.678-5" autoComplete="off" autoCapitalize="characters" enterKeyHint="next"
            value={rut} onChange={(e) => setRut(e.target.value)} onBlur={() => esRutValido(rut) && setRut(formatearRut(rut))}
          />
          <Casilla marcada={leyo} onCambio={setLeyo}>Leí el contenido o me lo explicaron.</Casilla>
          {aviso}
          <Boton onClick={continuar} cargando={enviando} icono={ArrowRight} completo>Continuar</Boton>
        </Seccion>
      </PortalPagina>
    );
  }

  const identidad = persona?.enLista ? (
    <p className="text-[17px] font-semibold text-[var(--pt-text)]">{persona.nombre}<span className="block text-[14px] font-normal text-[var(--pt-text-soft)]">RUT {rut}</span></p>
  ) : (
    <div className="flex flex-col gap-4">
      <Aviso titulo="Tu RUT no está en la lista de esta actividad">Puedes seguir igual. Quedará anotado que no estabas en la lista.</Aviso>
      <CampoTexto etiqueta="Nombre y apellidos" autoComplete="off" maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <CampoTexto etiqueta="Empresa (si es otra)" autoComplete="off" maxLength={120} value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
    </div>
  );
  const volver = () => { setError(null); setPaso(paso === "negativa" ? "firmar" : "leer"); };

  if (paso === "negativa") {
    return (
      <PortalPagina titulo="No quiero firmar" descripcion={registro.titulo}>
        {identidad}
        <AreaTexto etiqueta="Motivo (opcional)" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {aviso}
        <Boton onClick={() => (faltaNombre ? setError("Escribe tu nombre completo.") : enviar({ negativa: true, motivo }))} cargando={enviando} completo>Registrar que no firmo</Boton>
        <Boton variante="texto" onClick={volver} completo>Volver a la firma</Boton>
      </PortalPagina>
    );
  }

  return (
    <PortalPagina titulo="Firma con el dedo" descripcion={registro.titulo}>
      {identidad}
      {persona?.enLista && (
        <CampoTexto
          etiqueta="Tu correo personal (opcional)" ayuda="Para enviarte una copia de lo que firmas." type="email" inputMode="email" autoComplete="off"
          value={correo} onChange={(e) => setCorreo(e.target.value)}
        />
      )}
      <Casilla marcada={acepta} onCambio={setAcepta}>{registro.consentimiento}</Casilla>
      <div className="flex flex-col gap-2">
        <PadFirma trazo={trazo} onCambio={setTrazo} />
        <Boton variante="texto" icono={Eraser} onClick={() => setTrazo([])} disabled={trazo.length === 0}>Borrar y firmar de nuevo</Boton>
      </div>
      <p className="text-[13px] leading-relaxed text-[var(--pt-text-muted)]">
        Se guardan tu RUT, tu firma, la hora y los datos de conexión de este teléfono, como respaldo del registro.{" "}
        <a href="/legal/privacidad" target="_blank" rel="noopener noreferrer" className="underline">Política de privacidad</a>
      </p>
      {aviso}
      <Boton onClick={firmar} cargando={enviando} icono={PenLine} completo>Enviar firma</Boton>
      <Boton variante="texto" onClick={() => { setError(null); setPaso("negativa"); }} completo>No quiero firmar</Boton>
      <Boton variante="texto" onClick={volver} completo>Volver al contenido</Boton>
    </PortalPagina>
  );
}
