"use client";

import { useState } from "react";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b";
import type { ProyectoRIC } from "@/lib/electrico/pliegos";
import { ENSAYOS_7_1_3 } from "@/lib/electrico/pliegos/puestaEnServicio";
import type {
  ModoCarga,
  SaveIRVE,
  ServicioRecarga,
} from "@/lib/electrico/pliegos/recargaVE";
import type {
  TipoSubestacion,
  AislanteTransformador,
} from "@/lib/electrico/pliegos/subestaciones";
import type { DestinoEmergencia } from "@/lib/electrico/pliegos/emergencia";
import type { ZonaExplosiva } from "@/lib/electrico/pliegos/ambientesExplosivos";

type Pliegos = NonNullable<ProyectoRIC["pliegos"]>;

function Campo({
  etiqueta,
  children,
}: {
  etiqueta: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span
        className="text-caption font-medium"
        style={{ color: "var(--text-secondary)" }}
      >
        {etiqueta}
      </span>
      {children}
    </label>
  );
}

function Numero({
  etiqueta,
  valor,
  onChange,
  step = "any",
}: {
  etiqueta: string;
  valor?: number;
  onChange: (valor: number | undefined) => void;
  step?: string;
}) {
  return (
    <Campo etiqueta={etiqueta}>
      <B2BInput
        type="number"
        step={step}
        value={valor ?? ""}
        onChange={(event) => {
          const raw = event.target.value;
          onChange(raw === "" ? undefined : Number(raw));
        }}
      />
    </Campo>
  );
}

function Opcion({
  etiqueta,
  valor,
  opciones,
  onChange,
}: {
  etiqueta: string;
  valor?: string;
  opciones: ReadonlyArray<readonly [string, string]>;
  onChange: (valor: string) => void;
}) {
  return (
    <Campo etiqueta={etiqueta}>
      <B2BSelect
        value={valor ?? ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Seleccionar…</option>
        {opciones.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </B2BSelect>
    </Campo>
  );
}

function Declaracion({
  etiqueta,
  valor,
  onChange,
}: {
  etiqueta: string;
  valor?: boolean;
  onChange: (valor: boolean | undefined) => void;
}) {
  return (
    <Campo etiqueta={etiqueta}>
      <B2BSelect
        value={valor === undefined ? "" : valor ? "si" : "no"}
        onChange={(event) =>
          onChange(
            event.target.value === "" ? undefined : event.target.value === "si",
          )
        }
      >
        <option value="">No declarado · verificar</option>
        <option value="si">Sí</option>
        <option value="no">No</option>
      </B2BSelect>
    </Campo>
  );
}

function Bloque({
  titulo,
  cita,
  children,
}: {
  titulo: string;
  cita: string;
  children: React.ReactNode;
}) {
  return (
    <details className="border-b border-[var(--border-subtle)] py-4 last:border-b-0">
      <summary
        className="cursor-pointer py-1 text-caption font-semibold"
        style={{ color: "var(--text-primary)" }}
      >
        {titulo}{" "}
        <span
          className="ml-1 font-normal"
          style={{ color: "var(--text-muted)" }}
        >
          {cita}
        </span>
      </summary>
      <div className="mt-4 grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
        {children}
      </div>
    </details>
  );
}

export default function PliegosRICDeclaraciones({
  proyecto,
  onChange,
}: {
  proyecto: ProyectoRIC;
  onChange: (pliegos: Pliegos) => void;
}) {
  const pliegos = proyecto.pliegos ?? {};
  const [saveId, setSaveId] = useState("");
  const [saveModo, setSaveModo] = useState<ModoCarga | "">("");
  const [savePotencia, setSavePotencia] = useState("");
  const [zonaNombre, setZonaNombre] = useState("");
  const [zonaTipo, setZonaTipo] = useState<ZonaExplosiva | "">("");

  const patchBlock = <K extends keyof Pliegos>(
    key: K,
    update: Partial<NonNullable<Pliegos[K]>>,
  ) => {
    const current = (pliegos[key] ?? {}) as NonNullable<Pliegos[K]>;
    onChange({ ...pliegos, [key]: { ...current, ...update } } as Pliegos);
  };

  const sub = pliegos.subestacion ?? {};
  const emergencia = pliegos.emergencia ?? {};
  const generacion = pliegos.autogeneracion ?? {};
  const explosivo = pliegos.ambienteExplosivo ?? {};
  const especiales = pliegos.especiales ?? {};
  const irve = pliegos.irve ?? {};
  const distribucion = pliegos.subsistemaDistribucion ?? {};
  const mantenimiento = pliegos.mantenimiento ?? {};
  const programa = mantenimiento.programa ?? {};
  const puesta = pliegos.puestaEnServicio ?? {};

  const agregarSave = () => {
    const potenciaKw = Number(savePotencia);
    if (
      !saveId.trim() ||
      saveModo === "" ||
      !Number.isFinite(potenciaKw) ||
      potenciaKw <= 0
    )
      return;
    const save: SaveIRVE = { id: saveId.trim(), modo: saveModo, potenciaKw };
    patchBlock("irve", { saves: [...(irve.saves ?? []), save] });
    setSaveId("");
    setSaveModo("");
    setSavePotencia("");
  };

  const agregarZona = () => {
    if (!zonaNombre.trim() || zonaTipo === "") return;
    patchBlock("ambienteExplosivo", {
      zonas: [
        ...(explosivo.zonas ?? []),
        { nombre: zonaNombre.trim(), zona: zonaTipo },
      ],
    });
    setZonaNombre("");
    setZonaTipo("");
  };

  const actualizarZona = (
    index: number,
    update: Partial<NonNullable<typeof explosivo.zonas>[number]>,
  ) => {
    const zonas = [...(explosivo.zonas ?? [])];
    zonas[index] = { ...zonas[index], ...update };
    patchBlock("ambienteExplosivo", { zonas });
  };

  const actualizarSave = (index: number, update: Partial<SaveIRVE>) => {
    const saves = [...(irve.saves ?? [])];
    saves[index] = { ...saves[index], ...update };
    patchBlock("irve", { saves });
  };

  return (
    <B2BPanel relleno="normal" marcas>
      <div className="mb-2">
        <h3
          className="text-caption font-semibold"
          style={{ color: "var(--text-primary)" }}
        >
          Declaraciones adicionales por pliego
        </h3>
        <p
          className="mt-2 text-caption leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          Completa solo los bloques aplicables. Los datos se guardan en esta
          pestaña; un bloque sin datos base queda “verificar”. Las exigencias y
          los numerales provienen de los verificadores RIC existentes.
        </p>
      </div>

      <Bloque titulo="Subestación" cita="RIC N°13 · 6, 7, 8, 9, 13 y 14">
        <Opcion
          etiqueta="Tipo de subestación"
          valor={sub.tipo}
          opciones={[
            ["AEREA", "Aérea"],
            ["NIVEL_PISO", "Nivel de piso"],
            ["INTERIOR_EDIFICIO", "Interior de edificio"],
            ["RECINTO_AISLADO", "Recinto aislado"],
            ["BOVEDA", "Bóveda"],
            ["COMPACTA", "Compacta"],
          ]}
          onChange={(v) =>
            patchBlock("subestacion", { tipo: v as TipoSubestacion })
          }
        />
        <Numero
          etiqueta="Tensión nominal (kV)"
          valor={sub.tensionNominalKv}
          onChange={(v) => patchBlock("subestacion", { tensionNominalKv: v })}
        />
        <Numero
          etiqueta="Potencia total de transformadores (kVA)"
          valor={sub.potenciaTotalKva}
          onChange={(v) => patchBlock("subestacion", { potenciaTotalKva: v })}
        />
        <Opcion
          etiqueta="Aislante del transformador"
          valor={sub.aislante}
          opciones={[
            ["SECO", "Seco"],
            ["ACEITE", "Aceite"],
            ["LIQUIDO_CLASE_K", "Líquido clase K"],
          ]}
          onChange={(v) =>
            patchBlock("subestacion", { aislante: v as AislanteTransformador })
          }
        />
        <Numero
          etiqueta="Altitud (m s.n.m.)"
          valor={sub.altitudM}
          onChange={(v) => patchBlock("subestacion", { altitudM: v })}
        />
        <Declaracion
          etiqueta="Proyecto por instalador clase A"
          valor={sub.proyectoPorInstaladorClaseA}
          onChange={(v) =>
            patchBlock("subestacion", { proyectoPorInstaladorClaseA: v })
          }
        />
        <Declaracion
          etiqueta="Unilineal visible en el recinto"
          valor={sub.unilinealVisible}
          onChange={(v) => patchBlock("subestacion", { unilinealVisible: v })}
        />
        <Numero
          etiqueta="Distancia entre fases (mm)"
          valor={sub.distanciaEntreFasesMm}
          onChange={(v) =>
            patchBlock("subestacion", { distanciaEntreFasesMm: v })
          }
        />
        <Numero
          etiqueta="Distancia fase-tierra (mm)"
          valor={sub.distanciaFaseTierraMm}
          onChange={(v) =>
            patchBlock("subestacion", { distanciaFaseTierraMm: v })
          }
        />
        <Numero
          etiqueta="Ventilación natural (m²)"
          valor={sub.ventilacionNaturalM2}
          onChange={(v) =>
            patchBlock("subestacion", { ventilacionNaturalM2: v })
          }
        />
        <Numero
          etiqueta="Ventilación forzada (renovaciones/h)"
          valor={sub.ventilacionForzadaRenovPorHora}
          onChange={(v) =>
            patchBlock("subestacion", { ventilacionForzadaRenovPorHora: v })
          }
        />
        <Declaracion
          etiqueta="Desconectador primario"
          valor={sub.desconectadorPrimario}
          onChange={(v) =>
            patchBlock("subestacion", { desconectadorPrimario: v })
          }
        />
        <Declaracion
          etiqueta="Estudio de coordinación con distribuidora"
          valor={sub.estudioCoordinacionConDistribuidora}
          onChange={(v) =>
            patchBlock("subestacion", {
              estudioCoordinacionConDistribuidora: v,
            })
          }
        />
        <Declaracion
          etiqueta="Puesta a tierra de protección MT"
          valor={sub.puestaATierraProteccionMT}
          onChange={(v) =>
            patchBlock("subestacion", { puestaATierraProteccionMT: v })
          }
        />
      </Bloque>

      <Bloque titulo="Emergencia" cita="RIC N°08 · 6–8">
        <Opcion
          etiqueta="Destino"
          valor={emergencia.destino}
          opciones={[
            ["ASISTENCIAL", "Asistencial"],
            ["EDUCACIONAL", "Educacional"],
            ["HOTEL", "Hotel"],
            ["TEATRO_CINE", "Teatro o cine"],
            ["AEROPUERTO", "Aeropuerto"],
            ["RECINTO_DEPORTIVO", "Recinto deportivo"],
            ["BAR_RESTAURANTE", "Bar o restaurante"],
            ["ESTACIONAMIENTO_CERRADO", "Estacionamiento cerrado"],
            ["ESTACION_SERVICIO", "Estación de servicio"],
            ["TRANSPORTE_SUBTERRANEO", "Transporte subterráneo"],
            ["AUTOPISTA", "Autopista"],
            ["ELECTROTERMINAL", "Electroterminal"],
            ["EDIFICIO", "Edificio"],
            ["PROCESO_INDUSTRIAL_CRITICO", "Proceso industrial crítico"],
            ["OTRO", "Otro"],
          ]}
          onChange={(v) =>
            patchBlock("emergencia", { destino: v as DestinoEmergencia })
          }
        />
        <Numero
          etiqueta="Pisos del edificio"
          valor={emergencia.pisos}
          onChange={(v) => patchBlock("emergencia", { pisos: v })}
        />
        <Numero
          etiqueta="Vehículos del estacionamiento"
          valor={emergencia.vehiculos}
          onChange={(v) => patchBlock("emergencia", { vehiculos: v })}
        />
        <Opcion
          etiqueta="¿Declara sistema de emergencia?"
          valor={
            emergencia.tieneSistema === undefined
              ? ""
              : emergencia.tieneSistema
                ? "si"
                : "no"
          }
          opciones={[
            ["si", "Sí"],
            ["no", "No"],
          ]}
          onChange={(v) =>
            patchBlock("emergencia", { tieneSistema: v === "si" })
          }
        />
        <Opcion
          etiqueta="Fuente"
          valor={emergencia.fuente}
          opciones={[
            ["BATERIAS", "Baterías"],
            ["GRUPO_ELECTROGENO", "Grupo electrógeno"],
            ["UPS", "UPS"],
            ["EMPALME_SEPARADO", "Empalme separado"],
            ["AUTOENERGIZADA", "Autoenergizada"],
          ]}
          onChange={(v) =>
            patchBlock("emergencia", {
              fuente: v as NonNullable<typeof emergencia.fuente>,
            })
          }
        />
        <Numero
          etiqueta="Autonomía (min)"
          valor={emergencia.autonomiaMin}
          onChange={(v) => patchBlock("emergencia", { autonomiaMin: v })}
        />
        <Numero
          etiqueta="Tensión final / nominal de batería (fracción)"
          valor={emergencia.tensionBateriaFraccion}
          onChange={(v) =>
            patchBlock("emergencia", { tensionBateriaFraccion: v })
          }
        />
        <Declaracion
          etiqueta="Batería estacionaria"
          valor={emergencia.bateriaEstacionaria}
          onChange={(v) => patchBlock("emergencia", { bateriaEstacionaria: v })}
        />
        <Declaracion
          etiqueta="Transferencia automática"
          valor={emergencia.transferenciaAutomatica}
          onChange={(v) =>
            patchBlock("emergencia", { transferenciaAutomatica: v })
          }
        />
        <Declaracion
          etiqueta="Registro de pruebas"
          valor={emergencia.registroPruebas}
          onChange={(v) => patchBlock("emergencia", { registroPruebas: v })}
        />
        <Declaracion
          etiqueta="Circuitos de alumbrado independientes"
          valor={emergencia.circuitosAlumbradoIndependientes}
          onChange={(v) =>
            patchBlock("emergencia", { circuitosAlumbradoIndependientes: v })
          }
        />
      </Bloque>

      <Bloque titulo="Autogeneración" cita="RIC N°09 · 5–11">
        <Numero
          etiqueta="Potencia de generación (kW)"
          valor={generacion.potenciaGeneracionKw}
          onChange={(v) =>
            patchBlock("autogeneracion", { potenciaGeneracionKw: v })
          }
        />
        <Numero
          etiqueta="Capacidad del empalme (kW)"
          valor={generacion.capacidadEmpalmeKw}
          onChange={(v) =>
            patchBlock("autogeneracion", { capacidadEmpalmeKw: v })
          }
        />
        <Opcion
          etiqueta="Alcance de la instalación"
          valor={
            generacion.inyectaARed === undefined
              ? ""
              : generacion.inyectaARed
                ? "red"
                : generacion.aislado
                  ? "aislado"
                  : "sin-inyeccion"
          }
          opciones={[
            ["red", "Inyecta a la red"],
            ["aislado", "Aislada"],
            ["sin-inyeccion", "Sin inyección declarada"],
          ]}
          onChange={(v) =>
            patchBlock("autogeneracion", {
              inyectaARed: v === "red",
              aislado: v === "aislado",
            })
          }
        />
        <Declaracion
          etiqueta="Usa convertidores estáticos"
          valor={generacion.usaConvertidoresEstaticos}
          onChange={(v) =>
            patchBlock("autogeneracion", { usaConvertidoresEstaticos: v })
          }
        />
        <Declaracion
          etiqueta="Protección de sobrecorriente en fases"
          valor={generacion.proteccionSobrecorrienteFases}
          onChange={(v) =>
            patchBlock("autogeneracion", { proteccionSobrecorrienteFases: v })
          }
        />
        <Declaracion
          etiqueta="Factibilidad de la distribuidora"
          valor={generacion.factibilidadDistribuidora}
          onChange={(v) =>
            patchBlock("autogeneracion", { factibilidadDistribuidora: v })
          }
        />
        <Declaracion
          etiqueta="Instalador clase A o B"
          valor={generacion.instaladorClaseAoB}
          onChange={(v) =>
            patchBlock("autogeneracion", { instaladorClaseAoB: v })
          }
        />
        <Declaracion
          etiqueta="Equipo de monitoreo de generación"
          valor={generacion.equipoMonitoreoGeneracion}
          onChange={(v) =>
            patchBlock("autogeneracion", { equipoMonitoreoGeneracion: v })
          }
        />
        <Declaracion
          etiqueta="Responsable técnico designado"
          valor={generacion.responsableTecnicoDesignado}
          onChange={(v) =>
            patchBlock("autogeneracion", { responsableTecnicoDesignado: v })
          }
        />
        <Declaracion
          etiqueta="Placa en caja de empalme"
          valor={generacion.placaEnCajaEmpalme}
          onChange={(v) =>
            patchBlock("autogeneracion", { placaEnCajaEmpalme: v })
          }
        />
      </Bloque>

      <Bloque titulo="Ambiente explosivo" cita="RIC N°12 · 7–12">
        <Declaracion
          etiqueta="Lista de sustancias"
          valor={explosivo.clasificacionAreas?.listaSustancias}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              clasificacionAreas: {
                ...explosivo.clasificacionAreas,
                listaSustancias: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Fuentes de escape identificadas"
          valor={explosivo.clasificacionAreas?.fuentesEscape}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              clasificacionAreas: {
                ...explosivo.clasificacionAreas,
                fuentesEscape: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Plano de zonas"
          valor={explosivo.clasificacionAreas?.planoZonas}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              clasificacionAreas: {
                ...explosivo.clasificacionAreas,
                planoZonas: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Instalador autorizado especializado"
          valor={explosivo.instaladorAutorizadoEspecializado}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              instaladorAutorizadoEspecializado: v,
            })
          }
        />
        <Declaracion
          etiqueta="Detector de arco en todos los circuitos (8.3.3)"
          valor={explosivo.detectorArcoEnTodosLosCircuitos}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              detectorArcoEnTodosLosCircuitos: v,
            })
          }
        />
        <Declaracion
          etiqueta="Cables al menos 450/750 V (11.1.2)"
          valor={explosivo.cablesAlMenos450_750V}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", { cablesAlMenos450_750V: v })
          }
        />
        <Declaracion
          etiqueta="Sellos en transiciones (11.1.6 / 12.4.5)"
          valor={explosivo.sellosEnTransiciones}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", { sellosEnTransiciones: v })
          }
        />
        <Declaracion
          etiqueta="Diferencial ≤ 30 mA en fuerza (12.7.3)"
          valor={explosivo.diferencial30mAEnFuerza}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", { diferencial30mAEnFuerza: v })
          }
        />
        <Declaracion
          etiqueta="Documentación de clasificación disponible"
          valor={explosivo.documentacion?.clasificacion}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              documentacion: { ...explosivo.documentacion, clasificacion: v },
            })
          }
        />
        <Declaracion
          etiqueta="Documentación de adecuación de modos disponible"
          valor={explosivo.documentacion?.adecuacionModos}
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              documentacion: { ...explosivo.documentacion, adecuacionModos: v },
            })
          }
        />
        <Declaracion
          etiqueta="Instrucciones y condiciones especiales disponibles"
          valor={
            explosivo.documentacion?.instrucciones &&
            explosivo.documentacion?.condicionesEspeciales
          }
          onChange={(v) =>
            patchBlock("ambienteExplosivo", {
              documentacion: {
                ...explosivo.documentacion,
                instrucciones: v,
                condicionesEspeciales: v,
              },
            })
          }
        />
        <div className="col-span-full border-t border-[var(--border-subtle)] pt-4">
          <p
            className="mb-2 text-caption font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Áreas clasificadas
          </p>
          <div className="flex flex-col gap-2">
            {(explosivo.zonas ?? []).map((zona, index) => (
              <div
                key={`${zona.nombre}-${index}`}
                className="grid grid-cols-1 gap-2 @xl:grid-cols-3"
              >
                <Campo etiqueta="Nombre del área">
                  <B2BInput
                    value={zona.nombre}
                    onChange={(e) =>
                      actualizarZona(index, { nombre: e.target.value })
                    }
                  />
                </Campo>
                <Opcion
                  etiqueta="Zona declarada"
                  valor={String(zona.zona)}
                  opciones={[
                    ["0", "0"],
                    ["1", "1"],
                    ["2", "2"],
                    ["20", "20"],
                    ["21", "21"],
                    ["22", "22"],
                  ]}
                  onChange={(v) =>
                    actualizarZona(index, { zona: Number(v) as ZonaExplosiva })
                  }
                />
                <Campo etiqueta="Modo de protección de los equipos">
                  <B2BInput
                    value={zona.modoProteccionEquipos ?? ""}
                    onChange={(e) =>
                      actualizarZona(index, {
                        modoProteccionEquipos: e.target.value,
                      })
                    }
                  />
                </Campo>
                <Opcion
                  etiqueta="Categoría de equipo declarada"
                  valor={
                    zona.categoriaEquipo === undefined
                      ? ""
                      : String(zona.categoriaEquipo)
                  }
                  opciones={[
                    ["1", "1"],
                    ["2", "2"],
                    ["3", "3"],
                  ]}
                  onChange={(v) =>
                    actualizarZona(index, {
                      categoriaEquipo: Number(v) as 1 | 2 | 3,
                    })
                  }
                />
                <Declaracion
                  etiqueta="Marcado para polvo"
                  valor={zona.marcadoParaPolvo}
                  onChange={(v) =>
                    actualizarZona(index, { marcadoParaPolvo: v })
                  }
                />
              </div>
            ))}
            <div className="grid grid-cols-1 items-end gap-2 @xl:grid-cols-3">
              <Campo etiqueta="Nueva área · nombre">
                <B2BInput
                  value={zonaNombre}
                  onChange={(e) => setZonaNombre(e.target.value)}
                />
              </Campo>
              <Opcion
                etiqueta="Nueva área · zona"
                valor={zonaTipo === "" ? "" : String(zonaTipo)}
                opciones={[
                  ["0", "0"],
                  ["1", "1"],
                  ["2", "2"],
                  ["20", "20"],
                  ["21", "21"],
                  ["22", "22"],
                ]}
                onChange={(v) => setZonaTipo(Number(v) as ZonaExplosiva)}
              />
              <button
                type="button"
                onClick={agregarZona}
                className="min-h-10 border border-[var(--border-default)] px-4 text-caption font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Agregar zona
              </button>
            </div>
          </div>
        </div>
      </Bloque>

      <Bloque titulo="Instalaciones especiales" cita="RIC N°11 · 3–6 y 16">
        <Declaracion
          etiqueta="Recinto asistencial: instalador A/B (3.4.1.2)"
          valor={especiales.asistencial?.instaladorClaseAB}
          onChange={(v) =>
            patchBlock("especiales", {
              asistencial: { ...especiales.asistencial, instaladorClaseAB: v },
            })
          }
        />
        <Declaracion
          etiqueta="Respaldo de emergencia grupos 0, 1 y 2 (3.4.8)"
          valor={especiales.asistencial?.respaldoEmergenciaGrupos012}
          onChange={(v) =>
            patchBlock("especiales", {
              asistencial: {
                ...especiales.asistencial,
                respaldoEmergenciaGrupos012: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Recinto educacional: diferenciales dedicados (4.3.5)"
          valor={especiales.educacional?.diferencialDedicadoPorCircuito}
          onChange={(v) =>
            patchBlock("especiales", {
              educacional: {
                ...especiales.educacional,
                diferencialDedicadoPorCircuito: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Enchufes con alvéolos protegidos (4.3.5)"
          valor={especiales.educacional?.enchufesAlveolosProtegidos}
          onChange={(v) =>
            patchBlock("especiales", {
              educacional: {
                ...especiales.educacional,
                enchufesAlveolosProtegidos: v,
              },
            })
          }
        />
        <Opcion
          etiqueta="Recinto húmedo o mojado (5.5–5.6)"
          valor={especiales.humedo?.clase}
          opciones={[
            ["HUMEDO", "Húmedo"],
            ["MOJADO", "Mojado"],
          ]}
          onChange={(v) =>
            patchBlock("especiales", {
              humedo: { ...especiales.humedo, clase: v as "HUMEDO" | "MOJADO" },
            })
          }
        />
        <Numero
          etiqueta="IPX declarado para recinto húmedo/mojado"
          valor={especiales.humedo?.ipxMinimo}
          onChange={(v) =>
            patchBlock("especiales", {
              humedo: { ...especiales.humedo, ipxMinimo: v },
            })
          }
        />
        <Numero
          etiqueta="Diferencial del recinto húmedo/mojado (mA)"
          valor={especiales.humedo?.diferencialMa}
          onChange={(v) =>
            patchBlock("especiales", {
              humedo: { ...especiales.humedo, diferencialMa: v },
            })
          }
        />
        <Declaracion
          etiqueta="Canalizaciones separadas de paredes (5.4.2)"
          valor={especiales.humedo?.canalizacionesSeparadasDePared}
          onChange={(v) =>
            patchBlock("especiales", {
              humedo: {
                ...especiales.humedo,
                canalizacionesSeparadasDePared: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Baño: equipotencial local suplementaria (6.4.2.2)"
          valor={especiales.bano?.equipotencialLocal}
          onChange={(v) =>
            patchBlock("especiales", {
              bano: { ...especiales.bano, equipotencialLocal: v },
            })
          }
        />
        <Numero
          etiqueta="Baño: IPX de conexiones de hidromasaje (6.5.3 / 6.5.4)"
          valor={especiales.bano?.hidromasajeConexionesIpx}
          onChange={(v) =>
            patchBlock("especiales", {
              bano: { ...especiales.bano, hidromasajeConexionesIpx: v },
            })
          }
        />
        <Numero
          etiqueta="Instalación provisional: duración prevista (meses)"
          valor={especiales.provisional?.duracionMeses}
          onChange={(v) =>
            patchBlock("especiales", {
              provisional: { ...especiales.provisional, duracionMeses: v },
            })
          }
        />
        <Numero
          etiqueta="Instalación provisional: renovaciones solicitadas"
          valor={especiales.provisional?.renovacionesSolicitadas}
          onChange={(v) =>
            patchBlock("especiales", {
              provisional: {
                ...especiales.provisional,
                renovacionesSolicitadas: v,
              },
            })
          }
        />
        <Declaracion
          etiqueta="Provisional: todos los circuitos con diferencial (16.4.3.4)"
          valor={especiales.provisional?.todosCircuitosConDiferencial}
          onChange={(v) =>
            patchBlock("especiales", {
              provisional: {
                ...especiales.provisional,
                todosCircuitosConDiferencial: v,
              },
            })
          }
        />
      </Bloque>

      <Bloque titulo="Recarga de vehículos eléctricos" cita="RIC N°15 · 5–17">
        <Opcion
          etiqueta="Tipo de servicio"
          valor={irve.servicio}
          opciones={[
            ["PRIVADO", "Privado"],
            ["PUBLICO", "Público"],
            ["ELECTROTERMINAL", "Electroterminal"],
          ]}
          onChange={(v) =>
            patchBlock("irve", { servicio: v as ServicioRecarga })
          }
        />
        <Opcion
          etiqueta="Esquema de tierra"
          valor={irve.esquemaTierra}
          opciones={[
            ["TN-S", "TN-S"],
            ["TN-C-S", "TN-C-S"],
            ["TN-C", "TN-C"],
            ["TT", "TT"],
            ["IT", "IT"],
          ]}
          onChange={(v) =>
            patchBlock("irve", {
              esquemaTierra: v as NonNullable<typeof irve.esquemaTierra>,
            })
          }
        />
        <Numero
          etiqueta="Sección de alimentador de cobre (mm²)"
          valor={irve.alimentadorCobreSeccionMm2}
          onChange={(v) =>
            patchBlock("irve", { alimentadorCobreSeccionMm2: v })
          }
        />
        <Declaracion
          etiqueta="Tablero con puerta, cubierta y placa IRVE (8.3)"
          valor={irve.tableroConPlacaIRVE}
          onChange={(v) => patchBlock("irve", { tableroConPlacaIRVE: v })}
        />
        <Declaracion
          etiqueta="Protecciones y barras identificadas en unilineal (8.4)"
          valor={irve.identificacionEnUnilineal}
          onChange={(v) => patchBlock("irve", { identificacionEnUnilineal: v })}
        />
        <Declaracion
          etiqueta="Estudio de coordinación y selectividad"
          valor={irve.estudioCoordinacionSelectividad}
          onChange={(v) =>
            patchBlock("irve", { estudioCoordinacionSelectividad: v })
          }
        />
        <Declaracion
          etiqueta="Protección contra sobretensión tipo 2"
          valor={irve.proteccionSobretensionTipo2}
          onChange={(v) =>
            patchBlock("irve", { proteccionSobretensionTipo2: v })
          }
        />
        <Declaracion
          etiqueta="Alimentada desde servicios comunes"
          valor={irve.desdeServiciosComunes}
          onChange={(v) => patchBlock("irve", { desdeServiciosComunes: v })}
        />
        <Declaracion
          etiqueta="Autorización del administrador"
          valor={irve.autorizacionAdministrador}
          onChange={(v) => patchBlock("irve", { autorizacionAdministrador: v })}
        />
        <Declaracion
          etiqueta="Sistema de gestión de carga instalado"
          valor={irve.sgcInstalado}
          onChange={(v) => patchBlock("irve", { sgcInstalado: v })}
        />
        <div className="col-span-full border-t border-[var(--border-subtle)] pt-4">
          <p
            className="mb-2 text-caption font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            SAVE declarados
          </p>
          <div className="flex flex-col gap-2">
            {(irve.saves ?? []).map((save, index) => (
              <div
                key={`${save.id}-${index}`}
                className="grid grid-cols-1 gap-2 @xl:grid-cols-4"
              >
                <Campo etiqueta="Identificador">
                  <B2BInput
                    value={save.id}
                    onChange={(e) =>
                      actualizarSave(index, { id: e.target.value })
                    }
                  />
                </Campo>
                <Opcion
                  etiqueta="Modo de carga"
                  valor={String(save.modo)}
                  opciones={[
                    ["1", "Modo 1"],
                    ["2", "Modo 2"],
                    ["3", "Modo 3"],
                    ["4", "Modo 4"],
                  ]}
                  onChange={(v) =>
                    actualizarSave(index, { modo: Number(v) as ModoCarga })
                  }
                />
                <Numero
                  etiqueta="Potencia (kW)"
                  valor={save.potenciaKw}
                  onChange={(v) =>
                    actualizarSave(index, { potenciaKw: v ?? 0 })
                  }
                />
                <Declaracion
                  etiqueta="Circuito exclusivo"
                  valor={save.circuitoExclusivo}
                  onChange={(v) =>
                    actualizarSave(index, { circuitoExclusivo: v })
                  }
                />
                <Numero
                  etiqueta="Protección del circuito (A)"
                  valor={save.inProteccionA}
                  onChange={(v) => actualizarSave(index, { inProteccionA: v })}
                />
                <Numero
                  etiqueta="Sección del circuito (mm²)"
                  valor={save.seccionCircuitoMm2}
                  onChange={(v) =>
                    actualizarSave(index, { seccionCircuitoMm2: v })
                  }
                />
                <Declaracion
                  etiqueta="Protección omnipolar"
                  valor={save.proteccionOmnipolar}
                  onChange={(v) =>
                    actualizarSave(index, { proteccionOmnipolar: v })
                  }
                />
                <Declaracion
                  etiqueta="SAVE exterior"
                  valor={save.exterior}
                  onChange={(v) => actualizarSave(index, { exterior: v })}
                />
              </div>
            ))}
            <div className="grid grid-cols-1 items-end gap-2 @xl:grid-cols-4">
              <Campo etiqueta="Nuevo SAVE · identificador">
                <B2BInput
                  value={saveId}
                  onChange={(e) => setSaveId(e.target.value)}
                />
              </Campo>
              <Opcion
                etiqueta="Modo de carga"
                valor={saveModo === "" ? "" : String(saveModo)}
                opciones={[
                  ["1", "Modo 1"],
                  ["2", "Modo 2"],
                  ["3", "Modo 3"],
                  ["4", "Modo 4"],
                ]}
                onChange={(v) => setSaveModo(Number(v) as ModoCarga)}
              />
              <Campo etiqueta="Nuevo SAVE · potencia (kW)">
                <B2BInput
                  type="number"
                  min="0"
                  step="any"
                  value={savePotencia}
                  onChange={(e) => setSavePotencia(e.target.value)}
                />
              </Campo>
              <button
                type="button"
                onClick={agregarSave}
                className="min-h-10 border border-[var(--border-default)] px-4 text-caption font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Agregar SAVE
              </button>
            </div>
          </div>
        </div>
      </Bloque>

      <Bloque titulo="Subsistema de distribución" cita="RIC N°16 · 4">
        <Declaracion
          etiqueta="Factibilidad de suministro (4.2)"
          valor={distribucion.factibilidadDistribuidora}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", {
              factibilidadDistribuidora: v,
            })
          }
        />
        <Declaracion
          etiqueta="Contrato privado de la comunidad (4.4)"
          valor={distribucion.contratoPrivadoComunidad}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", {
              contratoPrivadoComunidad: v,
            })
          }
        />
        <Declaracion
          etiqueta="Instaladores autorizados (4.5)"
          valor={distribucion.instaladoresAutorizados}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", { instaladoresAutorizados: v })
          }
        />
        <Declaracion
          etiqueta="Instalaciones declaradas e inscritas en SEC (4.6)"
          valor={distribucion.declaradasInscritasSEC}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", { declaradasInscritasSEC: v })
          }
        />
        <Declaracion
          etiqueta="Servidumbres de conexión directa (4.7)"
          valor={distribucion.servidumbresConexionDirecta}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", {
              servidumbresConexionDirecta: v,
            })
          }
        />
        <Declaracion
          etiqueta="Falla de una unidad aislada del resto (4.8)"
          valor={distribucion.aislamientoFallaUnidad}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", { aislamientoFallaUnidad: v })
          }
        />
        <Declaracion
          etiqueta="Medios de respuesta a falla general (4.8)"
          valor={distribucion.mediosRespuestaFallaGeneral}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", {
              mediosRespuestaFallaGeneral: v,
            })
          }
        />
        <Declaracion
          etiqueta="Responsable de operación y mantenimiento (4.10)"
          valor={distribucion.responsableOperacionMantenimiento}
          onChange={(v) =>
            patchBlock("subsistemaDistribucion", {
              responsableOperacionMantenimiento: v,
            })
          }
        />
      </Bloque>

      <Bloque
        titulo="Mantenimiento y seguridad eléctrica"
        cita="RIC N°17 · 5–6"
      >
        <Declaracion
          etiqueta="Programa de mantenimiento (6.1.1)"
          valor={programa.mantenimiento}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, mantenimiento: v },
            })
          }
        />
        <Declaracion
          etiqueta="Evaluación de riesgos (6.1.2 / 6.2)"
          valor={programa.evaluacionRiesgos}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, evaluacionRiesgos: v },
            })
          }
        />
        <Declaracion
          etiqueta="Inspección (6.1.3)"
          valor={programa.inspeccion}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, inspeccion: v },
            })
          }
        />
        <Declaracion
          etiqueta="Procedimientos de trabajo seguro (6.1.4 / 6.3)"
          valor={programa.procedimientos}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, procedimientos: v },
            })
          }
        />
        <Declaracion
          etiqueta="Capacitación (6.1.5)"
          valor={programa.capacitacion}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, capacitacion: v },
            })
          }
        />
        <Declaracion
          etiqueta="Plan de emergencia (6.1.6)"
          valor={programa.emergencia}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, emergencia: v },
            })
          }
        />
        <Declaracion
          etiqueta="Auditorías (6.1.7)"
          valor={programa.auditorias}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, auditorias: v },
            })
          }
        />
        <Declaracion
          etiqueta="Profesionales competentes (5.3)"
          valor={programa.profesionalesCompetentes}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              programa: { ...programa, profesionalesCompetentes: v },
            })
          }
        />
        <Declaracion
          etiqueta="Empresa con instalador autorizado (5.4)"
          valor={mantenimiento.empresaMantenimientoConInstalador}
          onChange={(v) =>
            patchBlock("mantenimiento", {
              empresaMantenimientoConInstalador: v,
            })
          }
        />
        <Declaracion
          etiqueta="PTS incorpora las cinco reglas de oro (6.3.2)"
          valor={mantenimiento.ptsCincoReglasOro}
          onChange={(v) =>
            patchBlock("mantenimiento", { ptsCincoReglasOro: v })
          }
        />
        <Declaracion
          etiqueta="Tierras temporales conforme a ASTM F855-19a (6.4.3)"
          valor={mantenimiento.tierrasTemporalesASTM}
          onChange={(v) =>
            patchBlock("mantenimiento", { tierrasTemporalesASTM: v })
          }
        />
      </Bloque>

      <Bloque titulo="Puesta en servicio" cita="RIC N°19 · 5–9">
        <Declaracion
          etiqueta="Verificado por instalador autorizado (5.4 / 8.1.1.2)"
          valor={puesta.verificadoPorInstaladorAutorizado}
          onChange={(v) =>
            patchBlock("puestaEnServicio", {
              verificadoPorInstaladorAutorizado: v,
            })
          }
        />
        <Declaracion
          etiqueta="Inspección inicial antes de energizar (6.1)"
          valor={puesta.inspeccionAntesDeEnergizar}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { inspeccionAntesDeEnergizar: v })
          }
        />
        <Declaracion
          etiqueta="Ensayos en orden del pliego (7.1.3)"
          valor={puesta.ensayosEnOrden}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { ensayosEnOrden: v })
          }
        />
        <Declaracion
          etiqueta="Diferenciales verificados con instrumento (7.6.7)"
          valor={puesta.diferencialesVerificados}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { diferencialesVerificados: v })
          }
        />
        <Declaracion
          etiqueta="Informe de verificación inicial por tablero (8.1.2.3)"
          valor={puesta.informeVerificacionInicialPorTablero}
          onChange={(v) =>
            patchBlock("puestaEnServicio", {
              informeVerificacionInicialPorTablero: v,
            })
          }
        />
        <Declaracion
          etiqueta="Informe fotográfico de ensayos y etapas (8.1.2.3)"
          valor={puesta.informeFotografico}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { informeFotografico: v })
          }
        />
        <Declaracion
          etiqueta="Planos as-built y memoria (9.2.8.1)"
          valor={puesta.asBuiltYMemoria}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { asBuiltYMemoria: v })
          }
        />
        <Declaracion
          etiqueta="Declaración del instalador (9.2.8.2)"
          valor={puesta.declaracionInstalador}
          onChange={(v) =>
            patchBlock("puestaEnServicio", { declaracionInstalador: v })
          }
        />
        <div className="col-span-full grid grid-cols-1 gap-2 @xl:grid-cols-2">
          {ENSAYOS_7_1_3.map(([numeral, nombre]) => {
            const valor = puesta.ensayos?.[numeral];
            return (
              <Opcion
                key={numeral}
                etiqueta={`${numeral} · ${nombre}`}
                valor={
                  valor === true
                    ? "si"
                    : valor === false
                      ? "no"
                      : valor === null
                        ? "na"
                        : ""
                }
                opciones={[
                  ["si", "Realizado"],
                  ["no", "No realizado"],
                  ["na", "No aplica"],
                ]}
                onChange={(v) =>
                  patchBlock("puestaEnServicio", {
                    ensayos: {
                      ...puesta.ensayos,
                      [numeral]: v === "si" ? true : v === "no" ? false : null,
                    },
                  })
                }
              />
            );
          })}
        </div>
      </Bloque>
    </B2BPanel>
  );
}
