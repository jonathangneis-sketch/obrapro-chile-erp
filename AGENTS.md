<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Code Review Rules

Proyecto: ObraPro Chile ERP (Next.js App Router, React 19, TypeScript estricto, Firebase). Los textos de la interfaz y los informes van en español. Marca cada hallazgo como bloqueante, sugerencia o detalle, con archivo y línea.

Bloqueantes (siempre revisar):
- **Aislamiento entre organizaciones:** el `organizationId` y el uid salen del token verificado, nunca del cuerpo, la URL ni los parámetros. Toda ruta de `src/app/api` verifica sesión (`verificarSesionStaff` o la sesión del portal) antes de leer o escribir. El Admin SDK salta las reglas de Firestore: la sesión es la única barrera.
- **Datos de personal:** sueldo, AFP, banco y RUT solo para roles de nómina; los demás roles reciben listas blancas de campos. Nada de datos de personal en logs, correos, errores ni respuestas.
- **Errores:** nunca devolver `e.message` crudo al navegador; usar los mensajes del proyecto.
- **Cifras y normas legales:** ninguna constante legal (UTM, AFP, IMM, topes, plazos, tasas) se cambia sin la fuente oficial y su fecha en `registroVigencias.ts` / `vigenciaIndicadores.ts`. Lo no contrastado se marca `verificar`; nunca se interpreta como cumplimiento.
- **Pruebas:** un cambio no puede borrar, omitir (`skip`) ni debilitar pruebas para que pasen. Las pruebas de rutas deben fallar si se quita la protección que cubren.
- **Seguridad de reglas:** toda colección nueva lleva regla y prueba en `src/__tests__/firestore.rules.test.ts`.
- **Secretos:** ninguna llave, token ni credencial en el código, las pruebas o los logs.

Sugerencias: sin `any`, `as unknown as` ni `@ts-ignore`; Firestore nunca desde componentes de interfaz; diseño con las variables y componentes `B2B*` del proyecto, desde 320 px sin desborde lateral; `npm run coherencia` no puede subir.

Cada PR debe dejar claro: qué cambia, quién lo escribió, qué comprobaciones corrieron y qué queda pendiente para el dueño.
