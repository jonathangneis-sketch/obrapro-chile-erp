# Estado de cierre — 07-nov-2026

> Reconstruida el 07-nov-2026 a partir de los mensajes de commit y del registro
> de despliegues de Vercel. La versión original de esta nota se escribió en una
> copia del proyecto fuera de `C:\Estudios MVP` y nunca llegó al repositorio
> (ver «Una sola carpeta, una sola verdad» en `CLAUDE.md`).
> Documento histórico: el estado vigente está en `docs/engineering/MASTER_STATE.md`.

## Resumen

- Fase P1 (capa de aplicación) cerrada: ninguna página ni componente importa
  `ProjectRepository`, `FinanzasRepository` ni `RRHHDocumentosRepository` como
  valor; solo quedan imports de tipo.
- Suite completa en 4688/4688 al último push (`a97f93d4`).
- Los commits del ciclo están en producción y en estado READY en Vercel; no se
  vieron errores de runtime en las 2 h siguientes al último despliegue.

## Commits del ciclo

| Commit | Qué cambió | Deploy |
| ------ | ---------- | ------ |
| `4b287a80`, `696d0e33` | RRHH: formularios migrados al ApplicationService (lotes 1 y 2) | — |
| `4a367a09` | Finanzas: migración a `FinanzasApplicationService` | — |
| `f9d57533` | Proyectos: nuevo `ProjectApplicationService`; 18 archivos migrados. `create` sigue deshabilitado a propósito (las altas pasan por `POST /api/projects`) | — |
| `9b9f698f` | `MASTER_STATE.md` puesto al día (P1 cerrada, 31 motores, 4667 tests) | READY |
| `575dbd72` | Cron Previred: el regex del período acepta la redacción nueva («remuneraciones octubre 2026», sin «de») | READY |
| `09891970` | Cron Previred: si el regex falla, se intenta leer con IA. Ambos caminos pasan por la misma `validarParametrosPrevired` y fallan cerrado | READY |
| `bac53c26` | Sanitario: `auditRedAP` ya no invalida tramos con cifras sin fuente (detalle abajo) | READY |
| `a97f93d4` | Legal: regla pura única de vigencia de garantías en `src/lib/domain/legal/vigenciaGarantias.ts` | READY |

## Decisiones que conviene no deshacer

**Sanitario (`bac53c26`).** El DS 50 Art. 52 d.a deja **en blanco** la presión
mínima en el artefacto desde la matriz (página 24 del PDF oficial). La presión
máxima (Art. 84 l) se remite a la NCh 2485, que es una norma de pago y no está
en el repositorio. Por eso:
- Matriz bajo 4 m.c.a. → `VERIFICAR_PRESION_MINIMA`; sobre 50 m.c.a. →
  `VERIFICAR_PRESION_MAXIMA`. Ninguno de los dos invalida el tramo.
- Solo invalidan los incumplimientos con fuente: velocidad máxima (Art. 52) y
  menos de 7 m.c.a. con medios mecánicos.
- Algunas transcripciones web (modulor.cl) muestran «4 mca» en el Art. 52 d.a.
  El PDF oficial no lo trae: no «corregirlo» de vuelta.

**Legal (`a97f93d4`).** El pendiente «migrar `useFichaObra.ts` al service» era
un mal consejo: `legalApplicationService` arrastra `auditLogService`
(firebase-admin, solo servidor) y habría entrado al bundle del navegador. La
solución fue extraer la regla pura y dejar cada consumidor en su capa. Cambio
observable: el servidor cuenta los días con la fecha de Chile, no con la UTC de
Vercel.

## Pendientes

1. **Cron Previred: confirmar el resultado.** No se pudo verificar si las 7
   tasas AFP se siguen leyendo. Hay indicios de que Previred pasó de `<table>`
   a un diseño con divs, pero no hay evidencia firme porque el allowlist de red
   bloquea `previred.com`. Revisar el resultado de la próxima corrida
   (12:30 UTC, diaria) o la próxima alerta en `alertas_sistema/`.
2. **Datos normativos bloqueados.** Faltan la tabla VIII del DS 66, el
   contenido de la NCh 2485 y los grados-día del CEV. Existen, pero solo como
   imagen dentro de PDF oficiales, y el allowlist bloquea `sec.cl` y
   `minvu.gob.cl`. Solo se destraba si se adjuntan esos PDF a la conversación.
   Insistir con búsquedas no sirve.
3. **Residuos menores de P1.** Se revisaron al reconstruir esta nota.
   `actions/rrhh.ts` solo nombra `RRHHDocumentosRepository` en comentarios y
   textos. `api/portal/finiquitos/route.ts` lee con
   `DocumentosLaboralesAdminRepository` (Admin SDK) desde una ruta de
   servidor. Ninguno de los dos es un acoplamiento de la UI; queda decidir si
   esa ruta debe pasar por un service antes de entrar a P2.
4. **Fallos conocidos de agosto.** Hay que volver a verificar si siguen
   vigentes el de `firestore.rules` de «recursos» y el de la firma XML del SII
   con xml-crypto.
