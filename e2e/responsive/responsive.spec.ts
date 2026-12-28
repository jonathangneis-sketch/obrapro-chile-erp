/**
 * Auditoría responsive de ObraPro: abre cada pantalla en cada tamaño de
 * dispositivo y falla si algo se descompagina. Ver LEEME.md.
 */
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { descubrirRutas, type Sesion } from "./rutas";
import { revisarPagina, type Hallazgo } from "./revisar";

const MINIMO_TEXTO_PX = 9.5;

/** Dónde y cómo guarda ObraPro el tema elegido (src/lib/theme/_definitions.ts). */
const TEMA_CLAVE = process.env.RESP_TEMA_CLAVE ?? "obrapro:theme";
const TEMA_OSCURO = process.env.RESP_TEMA_OSCURO ?? "graphite";
const TEMA_CLARO = process.env.RESP_TEMA_CLARO ?? "obrapro-canvas";

const ESTADOS: Record<Exclude<Sesion, "publica">, string> = {
  // Reutiliza la sesión que ya guarda `npx playwright test --project=setup` (e2e/setup/login.setup.ts).
  staff: process.env.RESP_STAFF_STATE ?? "playwright/.auth/e2e-user.json",
  portal: process.env.RESP_PORTAL_STATE ?? "playwright/.auth/portal.json",
};

const ignorarConsola = process.env.RESP_IGNORAR_CONSOLA ? new RegExp(process.env.RESP_IGNORAR_CONSOLA) : null;

/** Congela animaciones y transiciones: la foto y las medidas no deben depender del momento exacto. */
const CSS_ESTABLE = `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}`;

async function esperarPantallaEstable(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.addStyleTag({ content: CSS_ESTABLE }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  // Dos cuadros de animación: el layout ya aplicó el CSS congelado antes de medir.
  await page
    .evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))
    .catch(() => undefined);
}

const lista = (h: Hallazgo[]) => h.map((x) => `  · ${x.selector} — ${x.detalle}`).join("\n");

const rutas = descubrirRutas();

test.describe("Auditoría responsive", () => {
  for (const ruta of rutas) {
    test.describe(ruta.plantilla, () => {
      if (ruta.sesion !== "publica") {
        const archivo = ESTADOS[ruta.sesion];
        test.use({ storageState: fs.existsSync(archivo) ? archivo : undefined });
      }

      test(`${ruta.url}`, async ({ page }, info) => {
        test.skip(Boolean(ruta.omitida), ruta.omitida);
        if (ruta.sesion !== "publica") {
          const archivo = ESTADOS[ruta.sesion];
          test.skip(!fs.existsSync(archivo), `falta la sesión ${ruta.sesion} (${archivo}); ver LEEME.md`);
        }

        const movil = Boolean(info.project.use.isMobile);
        const erroresConsola: string[] = [];
        page.on("pageerror", (e) => erroresConsola.push(`excepción: ${e.message}`));
        page.on("console", (m) => {
          if (m.type() !== "error") return;
          const texto = m.text();
          // Los «Failed to load resource» se informan abajo con su URL (más útil que el texto del navegador).
          if (texto.startsWith("Failed to load resource")) return;
          if (ignorarConsola?.test(texto)) return;
          erroresConsola.push(texto.slice(0, 300));
        });
        const origen = new URL(info.project.use.baseURL ?? "http://localhost:3000").origin;
        const peticionesFallidas: string[] = [];
        page.on("response", (res) => {
          const estado = res.status();
          if (estado < 400) return;
          const url = res.url();
          const texto = `${estado} ${url.replace(origen, "")}`;
          if (ignorarConsola?.test(texto)) return;
          peticionesFallidas.push(texto.slice(0, 200));
        });
        page.on("requestfailed", (req) => {
          const texto = `sin respuesta (${req.failure()?.errorText ?? "?"}) ${req.url().replace(origen, "")}`;
          if (ignorarConsola?.test(texto)) return;
          peticionesFallidas.push(texto.slice(0, 200));
        });

        // La app guarda su tema en localStorage (no sigue prefers-color-scheme): se fija antes de cargar.
        const oscuro = info.project.use.colorScheme === "dark";
        await page.addInitScript(
          ([clave, valor]) => {
            try {
              window.localStorage.setItem(clave, valor);
            } catch {
              /* sin almacenamiento: queda el tema por defecto */
            }
          },
          [TEMA_CLAVE, oscuro ? TEMA_OSCURO : TEMA_CLARO] as const,
        );

        const respuesta = await page.goto(ruta.url, { waitUntil: "domcontentloaded" });
        await esperarPantallaEstable(page);

        expect.soft(respuesta?.status() ?? 0, `la pantalla respondió ${respuesta?.status()}`).toBeLessThan(400);

        const final = new URL(page.url());
        const pideLogin = /\/(portal\/)?login(\/|$)/.test(final.pathname) && !/login/.test(ruta.url);
        // Ruta que se creía pública pero está protegida por el proxy: se informa y se omite (no es un desborde).
        test.skip(pideLogin && ruta.sesion === "publica", `${ruta.url} requiere sesión: agrégala a RESP_RUTAS con su sesión o corre con e2e/.auth`);
        expect(pideLogin, `redirigió a ${final.pathname}: la sesión guardada venció o no tiene permiso para ${ruta.url}`).toBe(false);

        const r = await page.evaluate(revisarPagina, { movil, minimoTexto: MINIMO_TEXTO_PX });

        const captura = await page.screenshot({ fullPage: true });
        await info.attach("pantalla", { body: captura, contentType: "image/png" });
        await info.attach("medidas.json", { body: JSON.stringify({ ruta, proyecto: info.project.name, ...r, erroresConsola, peticionesFallidas }, null, 2), contentType: "application/json" });

        const carpeta = process.env.RESP_SALIDA;
        if (carpeta) {
          fs.mkdirSync(carpeta, { recursive: true });
          const nombre = `${info.project.name}__${ruta.url.replace(/[^a-z0-9]+/gi, "_") || "_raiz"}.json`;
          fs.writeFileSync(path.join(carpeta, nombre), JSON.stringify({ ruta, proyecto: info.project.name, ...r, erroresConsola, peticionesFallidas }, null, 2));
        }

        if (r.tactilesJustos.length) info.annotations.push({ type: "advertencia", description: `Botones de 24–44 px (difíciles con guantes):\n${lista(r.tactilesJustos)}` });
        if (r.textoRecortado.length) info.annotations.push({ type: "advertencia", description: `Texto recortado sin «…»:\n${lista(r.textoRecortado)}` });

        expect.soft(r.desbordeHorizontal, `la página se mueve de lado ${r.desbordeHorizontal} px en ${r.anchoVentana} px`).toBe(0);
        expect.soft(r.cortados, `elementos que se salen de la pantalla:\n${lista(r.cortados)}`).toEqual([]);
        expect.soft(r.textoChico, `texto bajo ${MINIMO_TEXTO_PX} px:\n${lista(r.textoChico)}`).toEqual([]);
        expect.soft(r.tactilesChicos, `botones o campos menores a 24 px:\n${lista(r.tactilesChicos)}`).toEqual([]);
        expect.soft(peticionesFallidas, `peticiones que fallaron (4xx/5xx o sin respuesta):\n${peticionesFallidas.map((e) => `  · ${e}`).join("\n")}`).toEqual([]);
        expect.soft(erroresConsola, `errores en la consola del navegador:\n${erroresConsola.map((e) => `  · ${e}`).join("\n")}`).toEqual([]);
      });
    });
  }
});
