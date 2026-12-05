## Qué cambia y por qué

(Una o dos frases en español, sin jerga.)

## Tipo

- [ ] Corrección de error
- [ ] Función nueva
- [ ] Pruebas
- [ ] Datos legales / normativa (cifra, fuente y fecha de consulta abajo)
- [ ] Refactorización o endurecimiento de seguridad
- [ ] Configuración (CI, agentes, GitHub)

## Quién lo hizo y quién lo revisó

- Autor (agente o persona):
- Revisor independiente (no puede ser el autor):

## Comprobaciones (la CI las corre; pega aquí lo que no corra sola)

- [ ] `npm run coherencia` sin regresiones
- [ ] `npx tsc --noEmit` sin errores
- [ ] `npm run lint` sin errores
- [ ] `npm test` en verde, sin pruebas borradas ni omitidas sin motivo
- [ ] Si toca `firestore.rules`: `npm run test:rules` en verde
- [ ] Si toca una pantalla: se revisó desde 320 px sin desborde

## Seguridad y datos

- [ ] El `organizationId` sale del token, nunca de la petición
- [ ] Ninguna respuesta de error expone `e.message` crudo ni datos de personal de más
- [ ] Sin secretos, llaves ni datos reales en el código, logs o pruebas

## Pendiente para el dueño

(Despliegue de reglas, variables en Vercel, valores `verificar`, decisiones abiertas.)
