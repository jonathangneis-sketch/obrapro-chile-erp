// Conecta el Recorrido de introducción al shell (DashboardShell, Sidebar, CommandCenter).
// Conserva CRLF/LF. Idempotente: si una edición ya está, la omite.
// Uso, desde la raíz del repo:  node aplicar-recorrido-intro.mjs [--dry]
import { readFileSync, writeFileSync } from "node:fs";

const DRY = process.argv.includes("--dry");
let fallas = 0;

function editar(ruta, ediciones) {
  console.log(ruta);
  const crudo = readFileSync(ruta, "utf8");
  const crlf = crudo.includes("\r\n");
  let s = crlf ? crudo.replace(/\r\n/g, "\n") : crudo;
  for (const { id, ya, patron, reemplazo } of ediciones) {
    if (s.includes(ya)) {
      console.log(`  = ${id}: ya aplicada`);
      continue;
    }
    const re = new RegExp(patron.source, patron.flags.includes("g") ? patron.flags : patron.flags + "g");
    const n = (s.match(re) || []).length;
    if (n !== 1) {
      console.error(`  ! ${id}: ancla encontrada ${n} veces (se esperaba 1)`);
      fallas++;
      continue;
    }
    s = s.replace(re, reemplazo);
    console.log(`  + ${id}`);
  }
  if (!DRY) writeFileSync(ruta, crlf ? s.replace(/\n/g, "\r\n") : s);
}

editar("src/components/kernel/DashboardShell.tsx", [
  {
    id: "import RecorridoIntro",
    ya: 'import RecorridoIntro from "./RecorridoIntro";',
    patron: /import \{ RouteGuard \} from "\.\/RouteGuard";\n/,
    reemplazo: (m) => `${m}import RecorridoIntro from "./RecorridoIntro";\n`,
  },
  {
    id: "montar <RecorridoIntro />",
    ya: "<RecorridoIntro />",
    patron: /(<RouteGuard>\{children\}<\/RouteGuard>\n(\s*)<\/div>\n)/,
    reemplazo: (m, bloque, sangria) => `${bloque}${sangria}<RecorridoIntro />\n`,
  },
]);

editar("src/components/kernel/Sidebar.tsx", [
  {
    id: "ancla menu",
    ya: 'data-recorrido="menu"',
    patron: /aria-label="Secciones corporativas"/,
    reemplazo: 'aria-label="Secciones corporativas"\n          data-recorrido="menu"',
  },
  {
    id: "ancla menu-movil",
    ya: 'data-recorrido="menu-movil"',
    patron: /aria-label="Accesos móviles principales"/,
    reemplazo: 'aria-label="Accesos móviles principales"\n        data-recorrido="menu-movil"',
  },
  {
    id: "ancla cuenta",
    ya: 'data-recorrido="cuenta"',
    patron: /aria-label=\{`Menú de \$\{nombreUsuario\}`\}/,
    reemplazo: 'aria-label={`Menú de ${nombreUsuario}`}\n              data-recorrido="cuenta"',
  },
  {
    id: "import BotonRecorridoIntro",
    ya: "import { BotonRecorridoIntro }",
    patron: /import ThemeSelector from "@\/components\/kernel\/ThemeSelector";\n/,
    reemplazo: (m) => `${m}import { BotonRecorridoIntro } from "@/components/kernel/RecorridoIntro";\n`,
  },
  {
    id: "entrada «Recorrido de introducción» en el menú de la cuenta",
    ya: "<BotonRecorridoIntro",
    patron: /(<span>Organización<\/span>\n(\s*)<\/Link>\n)/,
    reemplazo: (m, bloque, sangria) =>
      `${bloque}${sangria}<BotonRecorridoIntro onAbrir={() => setUserDropdownAbierto(false)} />\n`,
  },
]);

editar("src/components/kernel/CommandCenter.tsx", [
  {
    id: "ancla buscador",
    ya: 'data-recorrido="buscador"',
    patron: /onClick=\{abrirBusqueda\}(\n\s*)className="group/,
    reemplazo: (m, salto) => `onClick={abrirBusqueda}${salto}data-recorrido="buscador"${salto}className="group`,
  },
  {
    id: "ancla avisos",
    ya: 'data-recorrido="avisos"',
    patron: /onClick=\{alternarAvisos\}(\n\s*)aria-label=\{/,
    reemplazo: (m, salto) => `onClick={alternarAvisos}${salto}data-recorrido="avisos"${salto}aria-label={`,
  },
]);


editar("src/components/ui/CookieNotice.tsx", [
  {
    id: "el aviso de cookies pausa el arranque automático del recorrido",
    ya: "data-bloquea-recorrido",
    patron: /(<div\n(\s*))role="status"/,
    reemplazo: (m, inicio, sangria) => `${inicio}role="status"${"\n"}${sangria}data-bloquea-recorrido=""`,
  },
]);

if (fallas) {
  console.error(`\n${fallas} edición(es) sin aplicar: revisa el archivo indicado y aplícala a mano.`);
  process.exitCode = 1;
}
