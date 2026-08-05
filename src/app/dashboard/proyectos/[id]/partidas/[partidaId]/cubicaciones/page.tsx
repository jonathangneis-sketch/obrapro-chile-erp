"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Plus, Trash2, ArrowLeft, Loader2, Calculator } from "lucide-react";

import {
  Cubicacion,
  TipoCubicacion,
  CubicacionInput,
} from "@/types/cubicacion";
import { calcularCubicacion } from "@/lib/services/cubicacionService";
import { CubicacionRepository } from "@/lib/repositories/CubicacionRepository";
import { Partida } from "@/types/core";
import { useAuth } from "@/contexts/AuthContext";
import { CATALOGO_PERFILES_ACERO } from "@/lib/data/aceroData";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "sonner"; // Assuming Sonner is used globally in the app, if not I can fallback to window.alert

// ── ZOD SCHEMAS ──────────────────────────────────────────────────

const baseSchema = z.object({
  nombre: z.string().min(1, "Nombre requerido"),
});

const formSchema = z.discriminatedUnion("tipo", [
  baseSchema.extend({
    tipo: z.literal("VOLUMEN"),
    largo: z.coerce.number().min(0.001),
    ancho: z.coerce.number().min(0.001),
    alto: z.coerce.number().min(0.001),
    multiplicador: z.coerce.number(),
  }),
  baseSchema.extend({
    tipo: z.literal("LONGITUD"),
    largo: z.coerce.number().min(0.001),
    multiplicador: z.coerce.number(),
  }),
  baseSchema.extend({
    tipo: z.literal("AREA_DESCUENTOS"),
    largo: z.coerce.number().min(0.001),
    alto: z.coerce.number().min(0.001),
    multiplicador: z.coerce.number(),
    vanos: z
      .array(
        z.object({
          nombre: z.string().min(1, "Requerido"),
          largo: z.coerce.number().min(0.001),
          alto: z.coerce.number().min(0.001),
          multiplicador: z.coerce.number(),
        }),
      )
      .default([]),
  }),
  baseSchema.extend({
    tipo: z.literal("ENFIERRADURA"),
    diametro: z.coerce
      .number()
      .refine((v) => [6, 8, 10, 12, 16, 18, 22, 25, 28, 32, 36].includes(v), {
        message: "Diámetro inválido",
      }),
    longitudNominal: z.coerce.number().min(0.001),
    cantidadBarras: z.coerce.number().min(1),
    traslapePorcentaje: z.coerce.number().min(0).max(100),
    perdidaPorcentaje: z.coerce.number().min(0).max(100),
  }),
  // ── LOTE 1: OBRAS CIVILES ──────────────────────────────────────────
  baseSchema.extend({
    tipo: z.literal("radier"),
    largo: z.coerce.number().min(0.001),
    ancho: z.coerce.number().min(0.001),
    espesorCapaM: z.coerce.number().min(0.001),
    mallaKgM2: z.coerce.number().min(0).optional(),
    multiplicador: z.coerce.number().default(1),
  }),
  baseSchema.extend({
    tipo: z.literal("muro_contencion"),
    largo: z.coerce.number().min(0.001),
    alturaPantallaM: z.coerce.number().min(0.001),
    espesorPantallaM: z.coerce.number().min(0.001),
    anchoZapataM: z.coerce.number().min(0.001),
    altoZapataM: z.coerce.number().min(0.001),
    multiplicador: z.coerce.number().default(1),
  }),
  baseSchema.extend({
    tipo: z.literal("escalera_hormigon"),
    huellaM: z.coerce.number().min(0.001),
    contrahuellaM: z.coerce.number().min(0.001),
    nPeldanos: z.coerce.number().min(1),
    anchoEscaleraM: z.coerce.number().min(0.001),
    espesorLosaM: z.coerce.number().min(0.001),
    multiplicador: z.coerce.number().default(1),
  }),
  baseSchema.extend({
    tipo: z.literal("excavacion_zanja"),
    largo: z.coerce.number().min(0.001),
    ancho: z.coerce.number().min(0.001),
    profundidadM: z.coerce.number().min(0.001),
    factorEsponjamiento: z.coerce.number().min(1).default(1.25),
    multiplicador: z.coerce.number().default(1),
  }),
  baseSchema.extend({
    tipo: z.literal("pavimento_capa"),
    largo: z.coerce.number().min(0.001),
    ancho: z.coerce.number().min(0.001),
    espesorCapaM: z.coerce.number().min(0.001),
    tipoBase: z.enum(["base_granular", "sub_base", "carpeta_asfaltica", "solado"]).default("base_granular"),
    multiplicador: z.coerce.number().default(1),
  }),
  baseSchema.extend({
    tipo: z.literal("movimiento_tierra_perfiles"),
    multiplicador: z.coerce.number().default(1),
    secciones: z.array(z.object({
      corteM2: z.coerce.number().min(0),
      rellenoM2: z.coerce.number().min(0),
      distM: z.coerce.number().min(0)
    })).default([])
  }),
  // ── LOTE 2: ACERO ESTRUCTURAL ──────────────────────────────────────
  baseSchema.extend({
    tipo: z.literal("acero_estructural_perfil"),
    largo: z.coerce.number().min(0.001),
    designacionPerfil: z.string().optional(),
    pesoLinealKgM: z.coerce.number().min(0).optional(),
    desarrolloM: z.coerce.number().min(0).optional(),
    espesorPerfilM: z.coerce.number().min(0).optional(),
    multiplicador: z.coerce.number().default(1),
  }),
]);

type FormValues = z.infer<typeof formSchema>;

const DEFAULT_VALUES: Partial<FormValues> = {
  tipo: "VOLUMEN",
  nombre: "",
  largo: 0,
  ancho: 0,
  alto: 0,
  multiplicador: 1,
};

export default function CubicacionesPage() {
  const { id: proyectoId, partidaId } = useParams() as {
    id: string;
    partidaId: string;
  };
  const { sesion } = useAuth();
  const router = useRouter();

  const [partida, setPartida] = useState<Partida | null>(null);
  const [cubicaciones, setCubicaciones] = useState<Cubicacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const form = useForm<FormValues>({
    // zodResolver + z.coerce en una discriminated union: el tipo de ENTRADA
    // de z.coerce.number() es `unknown` (antes de coercionar), pero
    // useForm<FormValues> espera el tipo de SALIDA (number) -- fricción de
    // tipos conocida y documentada de @hookform/resolvers con zod, no un
    // error real (en runtime coerciona y valida correctamente).
    resolver: zodResolver(formSchema) as any,
    defaultValues: DEFAULT_VALUES as any,
  });

  const {
    fields: vanosFields,
    append: appendVano,
    remove: removeVano,
  } = useFieldArray({
    control: form.control,
    name: "vanos" as never, // type safely mapped by zod when tipo == AREA_DESCUENTOS
  });

  const watchTipo = useWatch({ control: form.control, name: "tipo" });
  const formValues = useWatch({ control: form.control });

  // ── ON SNAPSHOT ────────────────────────────────────────────────

  useEffect(() => {
    // ⚠ Bug crítico corregido (05-ago-2026): antes verificaba
    // `(user as any).empresaId` -- una propiedad que NO existe en el User
    // de Firebase (silenciada por el cast a `any`). La condición era
    // SIEMPRE verdadera (`!undefined`), así que este efecto retornaba
    // temprano en cada carga y jamás llamaba a subscribePartida ni a
    // subscribeCubicaciones: la página de cubicación por partida (el WEDGE
    // que alimenta el presupuesto) nunca mostraba datos. La tenencia real
    // vive en `sesion.organizationId` (ver AuthContext.tsx), nunca en
    // `user` -- CubicacionRepository ni siquiera usa este parámetro
    // (marcado `_empresaId`, ignorado, conservado solo por compatibilidad
    // de firma), así que cualquier valor lo destraba; el problema era
    // puramente el guard roto de esta página.
    if (!sesion?.organizationId || !proyectoId || !partidaId) return;

    // Listen to Partida
    const unsubPartida = CubicacionRepository.subscribePartida(
      sesion.organizationId,
      proyectoId,
      partidaId,
      (p) => setPartida(p),
    );

    // Listen to Cubicaciones
    const unsubCubicaciones = CubicacionRepository.subscribeCubicaciones(
      sesion.organizationId,
      proyectoId,
      partidaId,
      (data) => {
        setCubicaciones(data);
        setLoading(false);
      },
    );

    return () => {
      unsubPartida();
      unsubCubicaciones();
    };
  }, [sesion?.organizationId, proyectoId, partidaId]);

  // ── HANDLERS ───────────────────────────────────────────────────

  const onSubmit = async (data: FormValues) => {
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      await CubicacionRepository.guardarYActualizarPartida(
        sesion.organizationId,
        proyectoId,
        partidaId,
        data as unknown as CubicacionInput,
      );
      toast?.success?.("Memoria guardada y APU actualizado");
      form.reset({ tipo: watchTipo as any, nombre: "", multiplicador: 1 });
    } catch (err) {
      toast?.error?.("Error al guardar: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cubiId: string) => {
    if (!sesion?.organizationId) return;
    if (
      !window.confirm(
        "¿Eliminar esta cubicación? Restará la cantidad del APU permanentemente.",
      )
    )
      return;

    try {
      await CubicacionRepository.eliminarCubicacionYActualizarPartida(
        sesion.organizationId,
        proyectoId,
        partidaId,
        cubiId,
      );
      toast?.success?.("Eliminada correctamente");
    } catch (err) {
      toast?.error?.("Error al eliminar: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // ── PRE-CÁLCULO VISUAL (On-the-fly) ────────────────────────────

  let calculoPreliminar = 0;
  try {
    // Only attempt if base parsing passes manually
    if (formValues.tipo) {
      calculoPreliminar = calcularCubicacion(formValues as any);
    }
  } catch (e) {
    calculoPreliminar = 0;
  }

  if (loading || !partida)
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--text-muted)]" />
      </div>
    );

  return (
    <div className="flex flex-col h-full lg:h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-black uppercase text-[var(--text-primary)]">
            Cubicaciones: {partida.codigo}
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            {partida.descripcion} ({partida.unidad as unknown as string})
          </p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 h-full overflow-hidden">
        {/* LISTADO (Auditoría) */}
        <Card className="flex-1 flex flex-col overflow-hidden border-[var(--border-default)] /10 shadow-sm bg-[var(--bg-surface)]/50 /5">
          <CardHeader className="bg-[var(--bg-base)] /50 border-b">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Memorias de Cálculo Asociadas</span>
              <div className="flex items-center gap-2 text-sm bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 px-3 py-1 rounded-full">
                <span>Total APU:</span>
                <span className="font-bold">
                  {partida.cantidad} {partida.unidad as unknown as string}
                </span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto">
            <Table>
              <TableHeader className="bg-[var(--bg-base)]/50 /50">
                <TableRow>
                  <TableHead>Nombre / Ubicación</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">
                    Aporte al APU ({partida.unidad as unknown as string})
                  </TableHead>
                  <TableHead className="w-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cubicaciones.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center py-8 text-[var(--text-secondary)]"
                    >
                      No hay cubicaciones registradas.
                    </TableCell>
                  </TableRow>
                ) : (
                  cubicaciones.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.nombre}</TableCell>
                      <TableCell>
                        <span className="text-xs bg-[var(--bg-surface)] px-2 py-1 rounded-md">
                          {c.tipo}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {c.cantidadFinal} {partida.unidad as unknown as string}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(c.id)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-900/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* FORMULARIO DINÁMICO */}
        <Card className="w-full lg:w-[450px] flex flex-col border-blue-200 dark:border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.05)] bg-[var(--bg-surface)]">
          <CardHeader className="bg-blue-50/50 dark:bg-blue-500/5 border-b border-blue-100 dark:border-blue-900">
            <CardTitle className="text-blue-900 dark:text-blue-100 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[var(--primary)]" />
              Nueva Memoria de Cálculo
            </CardTitle>
            <CardDescription>
              La cantidad se sumará atómicamente a la partida {partida.codigo}.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 flex-1 overflow-auto">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit as any)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="tipo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de Matemática</FormLabel>
                      <Select
                        onValueChange={(val) => {
                          field.onChange(val);
                          // Reset form keeping the type
                          form.reset({
                            tipo: val as any,
                            nombre: "",
                            multiplicador: 1,
                          });
                        }}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccione fórmula" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="VOLUMEN">
                            Cubo / Volumen (L×A×H)
                          </SelectItem>
                          <SelectItem value="AREA_DESCUENTOS">
                            Área Muros/Losa (con Vanos)
                          </SelectItem>
                          <SelectItem value="LONGITUD">Metro Lineal</SelectItem>
                          <SelectItem value="ENFIERRADURA">
                            Acero NCh 204 (Kg)
                          </SelectItem>
                          {/* LOTE 1 */}
                          <SelectItem value="radier">Radier (Lote 1)</SelectItem>
                          <SelectItem value="muro_contencion">Muro de Contención (Lote 1)</SelectItem>
                          <SelectItem value="escalera_hormigon">Escalera de Hormigón (Lote 1)</SelectItem>
                          <SelectItem value="excavacion_zanja">Excavación Zanja (Lote 1)</SelectItem>
                          <SelectItem value="pavimento_capa">Pavimento por Capa (Lote 1)</SelectItem>
                          <SelectItem value="movimiento_tierra_perfiles">Mov. Tierra (Perfiles) (Lote 1)</SelectItem>
                          {/* LOTE 2 */}
                          <SelectItem value="acero_estructural_perfil">Acero Estructural (Perfiles) (Lote 2)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="nombre"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre / Ubicación</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Eje A, Zapata 1" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* ── CONDICIONALES POR TIPO ── */}
                {watchTipo === "VOLUMEN" && (
                  <div className="grid grid-cols-3 gap-2">
                    <FormField
                      control={form.control}
                      name="largo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Largo (m)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="ancho"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ancho (m)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="alto"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Alto (m)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {watchTipo === "LONGITUD" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField
                      control={form.control}
                      name="largo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Largo Total (m)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {watchTipo === "AREA_DESCUENTOS" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 p-3 bg-[var(--bg-base)] rounded-md border">
                      <FormField
                        control={form.control}
                        name="largo"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Largo Base (m)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="alto"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Alto Base (m)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-[var(--text-secondary)] uppercase font-bold tracking-wider">
                          Descuentos (Vanos)
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            appendVano({
                              nombre: "Vano",
                              largo: 0,
                              alto: 0,
                              multiplicador: 1,
                            })
                          }
                        >
                          <Plus className="w-3 h-3 mr-1" /> Agregar
                        </Button>
                      </div>

                      {vanosFields.map((item, index) => (
                        <div
                          key={item.id}
                          className="grid grid-cols-[1fr_60px_60px_60px_30px] gap-2 items-end bg-red-50/50 dark:bg-red-900/10 p-2 rounded border border-red-100 dark:border-red-900"
                        >
                          <FormField
                            control={form.control}
                            name={`vanos.${index}.nombre` as never}
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input placeholder="Ventana" {...field} />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`vanos.${index}.largo` as never}
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    placeholder="L"
                                    type="number"
                                    step="0.01"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`vanos.${index}.alto` as never}
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    placeholder="H"
                                    type="number"
                                    step="0.01"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`vanos.${index}.multiplicador` as never}
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    placeholder="Cant"
                                    type="number"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-red-500"
                            onClick={() => removeVano(index)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {watchTipo === "ENFIERRADURA" && (
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="diametro"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Diámetro Comercial ($\phi$ mm)</FormLabel>
                          <Select
                            onValueChange={(v) => field.onChange(Number(v))}
                            value={field.value?.toString()}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Seleccione $\phi$" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {[6, 8, 10, 12, 16, 18, 22, 25, 28, 32, 36].map(
                                (d) => (
                                  <SelectItem key={d} value={d.toString()}>
                                    $\phi$ {d} mm
                                  </SelectItem>
                                ),
                              )}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <FormField
                        control={form.control}
                        name="longitudNominal"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Long. Corte (m)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="cantidadBarras"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Cant. Barras</FormLabel>
                            <FormControl>
                              <Input type="number" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="traslapePorcentaje"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Traslape (%)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.1" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="perdidaPorcentaje"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Pérdida (%)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.1" {...field} />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                )}

                {/* ── LOTE 1 ── */}
                {watchTipo === "radier" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField control={form.control} name="largo" render={({ field }) => (
                      <FormItem><FormLabel>Largo (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="ancho" render={({ field }) => (
                      <FormItem><FormLabel>Ancho (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="espesorCapaM" render={({ field }) => (
                      <FormItem><FormLabel>Espesor (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="mallaKgM2" render={({ field }) => (
                      <FormItem><FormLabel>Malla ACMA (kg/m²) opcional</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                )}

                {watchTipo === "muro_contencion" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField control={form.control} name="largo" render={({ field }) => (
                      <FormItem><FormLabel>Largo del Muro (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <div className="col-span-2 text-xs font-bold mt-2 border-b pb-1">Pantalla</div>
                    <FormField control={form.control} name="alturaPantallaM" render={({ field }) => (
                      <FormItem><FormLabel>Altura (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="espesorPantallaM" render={({ field }) => (
                      <FormItem><FormLabel>Espesor (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <div className="col-span-2 text-xs font-bold mt-2 border-b pb-1">Zapata</div>
                    <FormField control={form.control} name="anchoZapataM" render={({ field }) => (
                      <FormItem><FormLabel>Ancho (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="altoZapataM" render={({ field }) => (
                      <FormItem><FormLabel>Alto/Espesor (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                )}

                {watchTipo === "escalera_hormigon" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField control={form.control} name="nPeldanos" render={({ field }) => (
                      <FormItem><FormLabel>Nº Peldaños</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="anchoEscaleraM" render={({ field }) => (
                      <FormItem><FormLabel>Ancho Útil (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="huellaM" render={({ field }) => (
                      <FormItem><FormLabel>Huella (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="contrahuellaM" render={({ field }) => (
                      <FormItem><FormLabel>Contrahuella (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="espesorLosaM" render={({ field }) => (
                      <FormItem><FormLabel>Espesor Losa (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                )}

                {watchTipo === "excavacion_zanja" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField control={form.control} name="largo" render={({ field }) => (
                      <FormItem><FormLabel>Largo (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="ancho" render={({ field }) => (
                      <FormItem><FormLabel>Ancho (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="profundidadM" render={({ field }) => (
                      <FormItem><FormLabel>Profundidad (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="factorEsponjamiento" render={({ field }) => (
                      <FormItem><FormLabel>Esponjamiento</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                )}

                {watchTipo === "pavimento_capa" && (
                  <div className="grid grid-cols-2 gap-2">
                    <FormField control={form.control} name="tipoBase" render={({ field }) => (
                      <FormItem className="col-span-2"><FormLabel>Capa</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="base_granular">Base Granular</SelectItem>
                            <SelectItem value="sub_base">Sub-base</SelectItem>
                            <SelectItem value="carpeta_asfaltica">Carpeta Asfáltica</SelectItem>
                            <SelectItem value="solado">Solado</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="largo" render={({ field }) => (
                      <FormItem><FormLabel>Largo (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="ancho" render={({ field }) => (
                      <FormItem><FormLabel>Ancho (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                    <FormField control={form.control} name="espesorCapaM" render={({ field }) => (
                      <FormItem><FormLabel>Espesor (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                    )} />
                  </div>
                )}

                {watchTipo === "movimiento_tierra_perfiles" && (
                  <div className="text-sm p-4 bg-[var(--bg-surface)] border rounded">
                    Esta función requiere secciones transversales. Por ahora, utiliza “VOLUMEN” o “excavacion_zanja”.
                  </div>
                )}

                {/* ── LOTE 2 ── */}
                {watchTipo === "acero_estructural_perfil" && (
                  <div className="space-y-4">
                    <FormField control={form.control} name="designacionPerfil" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Designación (Catálogo)</FormLabel>
                        <Select
                          onValueChange={(val) => {
                            field.onChange(val);
                            if (val && val !== "otro" && CATALOGO_PERFILES_ACERO[val]) {
                              form.setValue("pesoLinealKgM", CATALOGO_PERFILES_ACERO[val].pesoLinealKgM);
                            }
                          }}
                          value={field.value || ""}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccione Perfil o escriba otro" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="otro">Otro (Manual)</SelectItem>
                            {Object.values(CATALOGO_PERFILES_ACERO).map((perfil) => (
                              <SelectItem key={perfil.designacion} value={perfil.designacion}>
                                {perfil.designacion} ({perfil.pesoLinealKgM} kg/m)
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <div className="grid grid-cols-2 gap-2">
                      <FormField control={form.control} name="largo" render={({ field }) => (
                        <FormItem><FormLabel>Largo Total (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                      )} />
                      <FormField control={form.control} name="pesoLinealKgM" render={({ field }) => (
                        <FormItem><FormLabel>Peso (kg/m) tabulado</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                      )} />
                      <div className="col-span-2 text-xs text-blue-600 mt-1">O usar geometría (si kg/m es vacío):</div>
                      <FormField control={form.control} name="desarrolloM" render={({ field }) => (
                        <FormItem><FormLabel>Desarrollo (m)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>
                      )} />
                      <FormField control={form.control} name="espesorPerfilM" render={({ field }) => (
                        <FormItem><FormLabel>Espesor Chapa (m)</FormLabel><FormControl><Input type="number" step="0.001" {...field} /></FormControl></FormItem>
                      )} />
                    </div>
                  </div>
                )}

                {watchTipo !== "ENFIERRADURA" && (
                  <FormField
                    control={form.control}
                    name="multiplicador"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Multiplicador General (Repeticiones)
                        </FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                )}

                {/* KPI DE PRE-CALCULO */}
                <div className="mt-6 p-4 rounded-lg bg-blue-600 text-[var(--text-primary)] flex items-center justify-between shadow-lg shadow-blue-500/20">
                  <div className="text-sm text-blue-100 font-medium">
                    Cantidad Calculada
                  </div>
                  <div className="text-2xl font-black">
                    {isNaN(calculoPreliminar)
                      ? 0
                      : calculoPreliminar.toFixed(2)}
                  </div>
                </div>

                <Button type="submit" className="w-full mt-4" disabled={saving}>
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Confirmar y Cargar al APU
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
