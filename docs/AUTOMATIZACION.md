# Qué está automatizado y cómo enterarte si algo falla

Resumen para quien no es técnico: hay tres vigilantes que trabajan solos. Tú
solo recibes un aviso cuando algo requiere tu atención.

| Vigilante | Qué hace | Cuándo corre | Cómo te avisa |
| --- | --- | --- | --- |
| CI (`ci.yml`) | Prueba cada cambio antes de fusionarlo: tipos, estilo, pruebas, reglas de seguridad y compilación | En cada PR y en cada fusión a `main` | El PR queda en rojo y no debe fusionarse |
| Vigilancia de producción (`vigilancia-produccion.yml`) | Pide la portada y el ingreso del sitio publicado y exige respuesta 200 | Cada 6 horas | GitHub envía un correo si el trabajo falla (ver abajo) |
| Dependabot (`dependabot.yml`) | Abre un PR cuando una librería tiene versión nueva o un aviso de seguridad | Lunes por la mañana (hora de Chile) y, para acciones de GitHub, una vez al mes | Aparece un PR; lo revisas y lo fusionas si el CI está en verde |
| Crons de la app (`vercel.json`) | UF y UTM, vencimientos de RR.HH., cobranza, suscripciones, plazos legales | Según cada cron en `vercel.json`: los de RR.HH. y plazos legales de lunes a viernes; UF y UTM a diario; el reporte semanal los domingos | Correo a la dirección de `ALERTAS_EMAIL` si un cron falla (si el sistema logra enviarlo) |

## Activar el correo de GitHub (una sola vez)

1. En GitHub: foto de perfil, Settings, Notifications.
2. En "System", sección "Actions", marca "Email" y "Send notifications for failed workflows only".
3. Ojo: GitHub avisa a quien creó o editó por última vez el horario del trabajo, no a todo el equipo (según su documentación; no lo comprobé en tu cuenta).

## Qué NO hace por sí solo

- No fusiona PR ni despliega a producción: eso lo decide una persona.
- No cambia variables de entorno ni toca Firestore.
- La vigilancia solo comprueba que el sitio responde; no prueba el ingreso con una cuenta real.
