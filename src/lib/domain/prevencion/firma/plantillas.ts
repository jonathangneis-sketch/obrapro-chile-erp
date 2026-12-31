/**
 * Plantillas de partida para los registros con firma. Textos propios de ObraPro:
 * son un borrador que la persona adapta a su obra antes de abrir las firmas.
 *
 * Lo que se afirma del DS 44 sale de sus arts. 13, 15, 16, 39 y 56, leídos en el
 * Diario Oficial el 2026-12-30 (ficha `ds-44-2024` de `registroVigencias.ts`). Esos
 * artículos no piden la charla diaria ni la firma de la persona: la firma es el
 * respaldo de la empresa, y así se dice.
 */
import type { TipoSesionFirma } from "./tipos";

export interface PlantillaFirma {
  id: string;
  tipo: TipoSesionFirma;
  titulo: string;
  contenido: string;
  duracionMin: number;
}

/** Qué cubre cada registro y qué no. Se muestra al crear la sesión. */
export const NOTA_TIPO: Record<TipoSesionFirma, string> = {
  charla: "Refuerzo antes de partir la jornada. No reemplaza la información de riesgos ni la capacitación del DS 44.",
  capacitacion:
    "El DS 44 pide un curso de al menos 8 horas, como máximo cada dos años, y otro de al menos 1 hora sobre uso de EPP, cada año, con cada ingreso y al cambiar de EPP. Anota la duración real y el resultado de la evaluación.",
  irl: "Se entrega antes de que la persona empiece y cada vez que cambia el proceso, la tecnología, los materiales o las sustancias. La firma es tu respaldo de que informaste.",
  entrega_epp: "Deja constancia de lo entregado. La capacitación en su uso es otro registro.",
  reglamento: "Cada persona recibe un ejemplar gratis. Sube el reglamento vigente en PDF para que lo pueda leer antes de firmar.",
  acta_comite: "El comité se reúne una vez al mes. Anota los acuerdos con su responsable y su plazo.",
};

export const PLANTILLAS_BASE: readonly PlantillaFirma[] = [
  {
    id: "base-altura", tipo: "charla", titulo: "Trabajo en altura", duracionMin: 10,
    contenido:
      "Antes de subir:\n- Revisa el arnés, los cabos y los mosquetones. Si algo está dañado, no se usa.\n- Confirma con tu jefatura el punto de anclaje.\n- Mira que el andamio o la escalera esté autorizado y completo.\n\nMientras trabajas:\n- Mantente siempre amarrado, también al desplazarte.\n- Asegura las herramientas y mantén despejada la zona de abajo.\n\nDetén el trabajo y avisa si hay viento fuerte, lluvia o falta una protección.",
  },
  {
    id: "base-excavacion", tipo: "charla", titulo: "Excavaciones y zanjas", duracionMin: 10,
    contenido:
      "Antes de entrar:\n- Espera la autorización de tu jefatura.\n- Revisa las paredes, la entibación y si entró agua.\n- Confirma dónde está la salida más cercana.\n\nMientras trabajas:\n- No acerques material ni maquinaria al borde.\n- Nunca trabajes solo dentro de la excavación.\n\nSal de inmediato y avisa si ves grietas, desprendimientos u olor a gas.",
  },
  {
    id: "base-orden", tipo: "charla", titulo: "Orden, aseo y vías de circulación", duracionMin: 5,
    contenido:
      "- Deja despejados pasillos, escaleras y salidas.\n- Retira clavos, despuntes y escombros al terminar cada tarea.\n- Guarda materiales y herramientas donde corresponde.\n- Avisa si una extensión eléctrica cruza el paso o está dañada.",
  },
  {
    id: "base-irl", tipo: "irl", titulo: "Información de riesgos laborales del puesto", duracionMin: 30,
    contenido:
      "Completa cada punto con los datos de esta obra y de la matriz de riesgos del puesto.\n\n1. Lugar de trabajo: características y accesos.\n2. Riesgos del puesto y medidas para prevenirlos, incluidas las de emergencia.\n3. Procedimientos de trabajo seguro.\n4. Productos y sustancias que se usan, y cómo manejarlos.\n5. Qué hacer en una emergencia: aviso, evacuación y punto de encuentro.",
  },
  {
    id: "base-capacitacion", tipo: "capacitacion", titulo: "Prevención de riesgos laborales", duracionMin: 480,
    contenido:
      "Temas tratados:\n1. Factores de riesgo del lugar de trabajo.\n2. Efectos en la salud.\n3. Medidas preventivas.\n4. Prestaciones de la Ley 16.744 y dónde atenderse.\n5. Plan de emergencias.\n6. Señalética.\n7. Prevención de incendios y uso de extintores.\n\nFacilitador y entidad:\nHorario:\nForma de evaluación y resultado:",
  },
  {
    id: "base-uso-epp", tipo: "capacitacion", titulo: "Uso y cuidado de los EPP", duracionMin: 60,
    contenido:
      "Temas tratados, con práctica:\n1. Partes de cada elemento.\n2. Cómo se coloca y se ajusta.\n3. Para qué no sirve: límites de uso.\n4. Limpieza y almacenamiento.\n5. Revisión diaria antes de usarlo.\n\nResultado de la evaluación y refuerzo, si hizo falta:",
  },
  {
    id: "base-entrega-epp", tipo: "entrega_epp", titulo: "Entrega de elementos de protección personal", duracionMin: 10,
    contenido:
      "Recibes los elementos indicados en este registro, sin costo para ti.\n\n- Revísalos ahora. Si algo viene dañado o no es de tu talla, dilo antes de firmar.\n- Úsalos durante toda la tarea que los requiere.\n- Pide el cambio cuando se dañen o se gasten.",
  },
  {
    id: "base-reglamento", tipo: "reglamento", titulo: "Reglamento interno de orden, higiene y seguridad", duracionMin: 0,
    contenido: "Recibes una copia del reglamento interno vigente de la empresa. Puedes abrirla y leerla en este mismo teléfono antes de firmar.",
  },
  {
    id: "base-acta", tipo: "acta_comite", titulo: "Reunión del comité paritario", duracionMin: 60,
    contenido: "Temas tratados:\n1.\n\nAcuerdos (responsable y plazo):\n1.\n\nPróxima reunión:",
  },
];
