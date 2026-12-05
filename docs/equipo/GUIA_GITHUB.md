# Guía: pasar a trabajar desde GitHub (5 pasos)

Hoy el trabajo más nuevo vive en el PC del dueño. El objetivo es que GitHub sea la fuente de verdad y que los agentes trabajen desde ahí. Publicar pasa a ser **tocar Merge** en una propuesta (PR). Referencia: `docs/equipo/EQUIPO-NUBE.md`.

## 1. Subir el código a GitHub (una vez)
Doble clic en `publicar-auto.bat` (o desde PowerShell: `cd "C:\Estudios MVP"; .\publicar-auto.bat`). Corre las comprobaciones, hace `git push origin main` y despliega las reglas de Firestore. Cuando termine, el repo en GitHub tiene todo lo último.

## 2. Proteger `main` (Settings > Branches > Add rule > `main`)
- Require a pull request before merging, con 1 aprobación.
- Require review from Code Owners (el archivo `.github/CODEOWNERS` ya apunta al dueño).
- Require status checks to pass: marcar los trabajos de `CI` y `Firebase Security Rules CI`.
- Dismiss stale pull request approvals when new commits are pushed.
- Do not allow bypassing the above settings (incluye administradores).
- Block force pushes y no permitir borrar la rama.

## 3. Crear las etiquetas
`gh auth login` y luego `bash scripts/crear-etiquetas.sh`.

## 4. Conectar los agentes (cada uno es opcional)
- **Claude en la nube:** en claude.ai/code conectar GitHub e instalar la app de Claude en el repo; las sesiones trabajan en ramas `claude/…` y abren PR.
- **Claude Action (`@claude` en issues/PR):** instalar la app, guardar el secreto `CLAUDE_CODE_OAUTH_TOKEN` (se genera con `claude setup-token`) y copiar `docs/equipo/plantillas-workflows/claude.yml.ejemplo` a `.github/workflows/claude.yml`.
- **OpenCode (`/oc`):** `opencode github install`, o instalar la app opencode-agent y guardar la llave del proveedor; copiar `opencode.yml.ejemplo`.
- **Codex:** conectar el repo en la configuración de Codex y activar la revisión automática; Codex lee las reglas de `AGENTS.md` (sección "Code Review Rules").
- **Antigravity:** se usa en el PC para pantallas; hace `git pull` antes y abre PR después.

Las llaves y tokens los pone el dueño en GitHub (Settings > Secrets). Ningún agente las ve ni las maneja.

## 5. Activar el horario de oficina
Las rutinas de lunes, miércoles, viernes y día 1 de mes ya existen en Claude. Al conectar GitHub se agregan los turnos de código (`probador-rutas` martes, `revisor` jueves).

## Reglas de convivencia
- Una tarea = un agente = una rama (`agente/<tema>`). Dos agentes no editan los mismos archivos a la vez.
- Quien escribe no se aprueba a sí mismo: otro agente revisa y el dueño hace Merge.
- Un agente nunca hace push a `main`, nunca despliega y nunca toca secretos.
