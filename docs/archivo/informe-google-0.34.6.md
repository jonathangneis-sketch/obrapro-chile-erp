# Ingreso con Google resuelto — 0.34.6 (25 de octubre de 2026)

## Resultado

El ingreso con Google funciona en producción:
**https://obrapro-chile.vercel.app**

Verificado con una sesión real, no solo con el build:

| Verificación | Resultado |
| --- | --- |
| `authorizedDomains` en Firebase Auth | ✅ incluye `obrapro-chile.vercel.app` y los dos alias del proyecto |
| Ventana de Google desde el botón | ✅ abre `accounts.google.com` con `context_uri=https://obrapro-chile.vercel.app` |
| Cuenta autenticada | ✅ `jonathan.gneis@gmail.com`, proveedores **google.com + password** |
| Claims de la cuenta | ✅ `organizationId`, `owner`, `SUPER_ADMIN`, plan `enterprise` |
| Sesión de servidor | ✅ `/dashboard` sobrevive una recarga completa (cookie `__session` válida) |
| Dashboard | ✅ «Centro de Operaciones» con la organización real |
| Errores de runtime en Vercel | ✅ ninguno |
| Deploy | ✅ `dpl_5oaFuAvpRv37bAQqR3LEMr5Zxcmj`, **READY**, production |
| Pruebas | ✅ 4076/4076 en 340 archivos |
| `tsc` limpio + build desde `npm ci` | ✅ sin errores |

## Qué estaba pasando

Firebase Auth solo tenía autorizados `localhost`,
`estudios-mvp.firebaseapp.com` y `estudios-mvp.web.app`. Cualquier intento desde
`obrapro-chile.vercel.app` devolvía `auth/unauthorized-domain` **antes** de
llegar a Google, y la app lo mostraba como «Este dominio aún no está habilitado
para ingresar con Google».

Se agregaron a `authorizedDomains`:

- `obrapro-chile.vercel.app`
- `obrapro-chile-jonathangneis-4056s-projects.vercel.app`
- `obrapro-chile-git-main-jonathangneis-4056s-projects.vercel.app`

El PATCH a Identity Toolkit respondió 200 y la lista se releyó después para
confirmar que quedó guardada.

## Cuentas que ya tenían contraseña

La cuenta `jonathan.gneis@gmail.com` existía con contraseña. Ahora tiene ambos
proveedores (`google.com` y `password`), así que puede entrar con cualquiera de
los dos.

Para que esto funcione con cualquier cuenta en el futuro se agregó vinculación
automática:

1. Si Google devuelve `auth/account-exists-with-different-credential`, el login
   precarga el correo de Google.
2. El usuario escribe su contraseña una vez.
3. `src/lib/auth/google.ts` vincula la credencial de Google a esa misma cuenta,
   **solo si el correo coincide**. Si la vinculación falla, el ingreso con
   contraseña igual se completa.
4. La próxima vez, «Continuar con Google» entra directo.

## El deploy también estaba bloqueado

El primer intento de publicar 0.34.5 falló en Vercel con un error de tipos de
`jsPDF` que en local no aparecía. La causa era `@types/jspdf@1.x`: una
dependencia obsoleta (jsPDF 3 trae sus propios tipos) que se fusionaba con la
declaración del paquete y tipaba `new jsPDF()` como el namespace del módulo.
La caché incremental de TypeScript ocultaba el problema en local; Vercel, que
compila desde cero, lo detectaba.

Se eliminó `@types/jspdf` y se verificó con `npm ci` + build limpio (0.34.6).
Ese es el deployment que está en producción.

## Importante para el usuario

- **Usa siempre `https://obrapro-chile.vercel.app`.** Los dominios de preview de
  Vercel (`obrapro-chile-<hash>-...vercel.app`) cambian en cada deployment y
  Firebase no permite comodines: en esos URLs Google seguirá diciendo que el
  dominio no está autorizado.
- Si algún día conectas `obrapro.cl` / `app.obrapro.cl`, hay que agregarlos a
  `authorizedDomains` (hoy no resuelven por DNS).
- `main` local sigue adelante de `origin/main`; no se hizo `push` por la regla
  del proyecto.

## Archivos

- `src/lib/auth/google.ts` — vinculación de la credencial de Google.
- `src/lib/auth/errorGoogle.ts` — traducción de errores y correo a precargar.
- `src/lib/auth/mensajeErrorAuth.ts` — mensajes actualizados.
- `src/contexts/AuthContext.tsx` — usa los helpers al iniciar sesión con correo.
- `src/app/(auth)/login/page.tsx` — precarga el correo y avisa el resultado.
- `package.json` / `package-lock.json` — 0.34.6, sin `@types/jspdf`.
- `CHANGELOG.md` — entradas 0.34.5 y 0.34.6.
- Etiquetas locales: `v0.34.5`, `v0.34.6`.
