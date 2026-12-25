# Cómo activar la protección de la rama `main` en GitHub

**Para quién:** el dueño del repositorio (Tatan). Es una configuración de GitHub: no está en el código y nadie más puede hacerla por ti.
**Cuánto tarda:** 5 minutos. **Cuándo:** antes de empezar a cobrar a clientes.

## Para qué sirve

Hoy, si una prueba falla (rojo), igual se puede unir el cambio a `main` y publicarlo. Con la protección activada, GitHub **no deja unir** un cambio si:

- las comprobaciones automáticas (tipos, lint, pruebas, reglas de Firestore, compilación) están en rojo, o
- tú no lo revisaste y aprobaste.

Los agentes (Claude, Codex, etc.) pueden proponer cambios por "Pull Request", pero no pueden saltarse esto.

## Antes de empezar (una sola vez)

1. Abre un Pull Request cualquiera (aunque sea un cambio mínimo) hacia `main` para que las comprobaciones corran **al menos una vez**. GitHub solo ofrece en la lista las comprobaciones que ya corrieron en los últimos 7 días.
2. Verifica que existan estas dos (pestaña **Checks** del PR):
   - `CI / ci`
   - `CI - Playwright E2E / e2e`

## Pasos exactos

1. Entra a GitHub, abre el repositorio y haz clic en **Settings** (arriba a la derecha de las pestañas).
2. Menú izquierdo: **Branches**. (En cuentas nuevas puede llamarse **Rules > Rulesets**: ver "Si ves Rulesets" abajo.)
3. En **Branch protection rules** haz clic en **Add branch protection rule** (o **Add classic branch protection rule**).
4. En **Branch name pattern** escribe: `main`
5. Marca estas casillas:
   - [x] **Require a pull request before merging**
     - [x] **Require approvals** → número: `1`
     - [x] **Require review from Code Owners** (el archivo `.github/CODEOWNERS` ya te nombra a ti como responsable de todo)
     - [x] **Dismiss stale pull request approvals when new commits are pushed**
   - [x] **Require status checks to pass before merging**
     - [x] **Require branches to be up to date before merging**
     - En el cuadro de búsqueda agrega: **`CI / ci`** (obligatoria desde el primer día).
     - Agrega también **`CI - Playwright E2E / e2e`** solo cuando lleve 2 o 3 semanas en verde de forma estable. Si todavía falla de vez en cuando, déjala sin marcar por ahora.
   - [x] **Require conversation resolution before merging**
   - [x] **Do not allow bypassing the above settings** (para que ni tú te saltes la regla por accidente; si algún día necesitas una urgencia, se desmarca un momento)
   - [x] **Restrict force pushes** / dejar **Allow force pushes** DESMARCADO
   - [x] Dejar **Allow deletions** DESMARCADO
6. Pulsa **Create** (o **Save changes**) abajo del todo.

## Lo que NO debes marcar como obligatorio

- **`Firebase Security Rules CI / test-rules`**: solo corre cuando cambian las reglas. En los demás PR se queda "esperando" para siempre y **bloquearía todo**. Las mismas pruebas de reglas ya están dentro de `CI / ci`.

## Si ves "Rulesets" en vez de "Branch protection rules"

Settings > Rules > Rulesets > **New ruleset** > **New branch ruleset**:

1. Nombre: `proteger-main`. Enforcement status: **Active**.
2. Target branches > **Add target** > **Include by pattern** > `main`.
3. Activa: **Restrict deletions**, **Block force pushes**, **Require a pull request before merging** (approvals: 1, Require review from Code Owners), **Require status checks to pass** (agrega `CI / ci`; marca "Require branches to be up to date").
4. **Create**.

## Cómo comprobar que quedó activa

1. Abre un PR de prueba cuyo CI falle a propósito (o espera a uno real en rojo).
2. El botón verde **Merge pull request** debe aparecer **bloqueado** con el texto "Required statuses must pass" o "Review required".
3. Intenta `git push origin main` desde un computador: debe rechazarlo ("protected branch").

## Otras dos cosas que conviene mirar en esa misma pantalla de Settings

- **Settings > Secrets and variables > Actions**: los flujos de CI ya **no usan** claves de Firebase ni de Resend (usan valores falsos). Si hay secretos de producción guardados ahí que ya no se usan, puedes borrarlos.
- **Settings > Actions > General > Fork pull request workflows**: deja "Require approval for all outside collaborators".

## Qué hace cada comprobación (por si te preguntas por qué demora)

| Comprobación | Qué verifica | Tiempo aprox. |
|---|---|---|
| `CI / ci` | coherencia, tipos (tsc), lint, pruebas unitarias con cobertura mínima, reglas de Firestore y Storage, compilación | 20 a 30 min |
| `CI - Playwright E2E / e2e` | compila, levanta la app y prueba en navegador las páginas públicas y que las rutas protegidas rechacen a quien no inició sesión | 15 a 25 min |
| `Firebase Security Rules CI / test-rules` | pruebas de reglas (solo si cambian reglas o repositorios) | 5 a 10 min |
