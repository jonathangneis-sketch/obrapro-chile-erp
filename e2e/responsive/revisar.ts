/**
 * Revisión que corre DENTRO de la página (se pasa a `page.evaluate`). Debe ser
 * autocontenida: nada de imports ni variables de afuera.
 *
 * Qué mide, y por qué cada cosa es un error y no un gusto:
 *  - desbordeHorizontal: la página se puede arrastrar de lado. En el celular
 *    es lo que más se nota como «se descompaginó».
 *  - cortados: el elemento más profundo que cruza el borde de la pantalla sin
 *    estar dentro de un contenedor con scroll propio. Es la causa real, no el
 *    contenedor que la hereda.
 *  - textoChico: letra bajo 9.5 px (regla del proyecto, CLAUDE.md).
 *  - tactilesChicos: botones o campos de menos de 24 px en pantallas táctiles
 *    (mínimo WCAG 2.5.8). Entre 24 y 44 px se informa como advertencia: con
 *    guantes en obra cuesta acertarle.
 *  - textoRecortado: texto que se corta sin «…» (advertencia).
 */
export interface Hallazgo {
  selector: string;
  detalle: string;
}

export interface ResultadoRevision {
  anchoVentana: number;
  desbordeHorizontal: number;
  cortados: Hallazgo[];
  textoChico: Hallazgo[];
  tactilesChicos: Hallazgo[];
  tactilesJustos: Hallazgo[];
  textoRecortado: Hallazgo[];
}

export function revisarPagina(opciones: { movil: boolean; minimoTexto: number }): ResultadoRevision {
  const LIMITE = 15;
  const doc = document.documentElement;
  const anchoVentana = doc.clientWidth;
  const desbordeHorizontal = Math.max(0, Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0) - anchoVentana);

  const estilo = (el: Element) => getComputedStyle(el);

  const visible = (el: Element): boolean => {
    if ((el as HTMLElement).closest("[aria-hidden='true'],[inert],template")) return false;
    const s = estilo(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    // Solo para lectores de pantalla (patrón sr-only: 1×1 px recortado): no es algo que se vea ni se toque.
    if (r.width <= 1 && r.height <= 1) return false;
    if (s.position === "absolute" && /rect\(0/.test(s.clip)) return false;
    return r.width > 0 && r.height > 0;
  };

  const dentroDeScroll = (el: Element): boolean => {
    for (let p = el.parentElement; p && p !== document.body && p !== doc; p = p.parentElement) {
      if (/(auto|scroll|hidden|clip)/.test(estilo(p).overflowX)) return true;
    }
    return false;
  };

  const selector = (el: Element): string => {
    const partes: string[] = [];
    let actual: Element | null = el;
    for (let i = 0; actual && i < 4 && actual !== document.body; i++) {
      let parte = actual.tagName.toLowerCase();
      if (actual.id) {
        parte += `#${actual.id}`;
        partes.unshift(parte);
        break;
      }
      const clases = (typeof actual.className === "string" ? actual.className : "")
        .split(/\s+/)
        .filter((c) => c && !c.includes(":") && !c.includes("["))
        .slice(0, 2);
      if (clases.length) parte += "." + clases.join(".");
      const testid = actual.getAttribute("data-testid");
      if (testid) parte += `[data-testid="${testid}"]`;
      partes.unshift(parte);
      actual = actual.parentElement;
    }
    return partes.join(" > ");
  };

  const textoDe = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

  const todos = Array.from(document.body ? document.body.querySelectorAll("*") : []).filter(
    (el) => !["SCRIPT", "STYLE", "NOSCRIPT", "LINK", "META", "BR"].includes(el.tagName),
  );
  const visibles = todos.filter(visible);

  // 1) Elementos que cruzan el borde de la pantalla (no los que están 100 % fuera: cajones cerrados).
  const cruzan = new Set<Element>();
  for (const el of visibles) {
    if (estilo(el).position === "fixed" && el.getBoundingClientRect().right <= anchoVentana + 1) continue;
    const r = el.getBoundingClientRect();
    const cruzaDerecha = r.left < anchoVentana && r.right > anchoVentana + 1;
    const cruzaIzquierda = r.left < -1 && r.right > 0;
    if ((cruzaDerecha || cruzaIzquierda) && !dentroDeScroll(el)) cruzan.add(el);
  }
  const cortados: Hallazgo[] = [];
  for (const el of cruzan) {
    const tieneHijoQueCruza = Array.from(el.querySelectorAll("*")).some((h) => cruzan.has(h));
    if (tieneHijoQueCruza) continue;
    const r = el.getBoundingClientRect();
    cortados.push({
      selector: selector(el),
      detalle: `ancho ${Math.round(r.width)} px, de ${Math.round(r.left)} a ${Math.round(r.right)} px (pantalla ${anchoVentana} px) «${textoDe(el)}»`,
    });
    if (cortados.length >= LIMITE) break;
  }

  // 2) Texto bajo el mínimo del proyecto.
  const textoChico: Hallazgo[] = [];
  for (const el of visibles) {
    const tieneTexto = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim().length > 0);
    if (!tieneTexto) continue;
    const tam = parseFloat(estilo(el).fontSize);
    if (tam < opciones.minimoTexto) {
      textoChico.push({ selector: selector(el), detalle: `${tam}px «${textoDe(el)}»` });
      if (textoChico.length >= LIMITE) break;
    }
  }

  // 3) Objetivos táctiles (solo pantallas táctiles). Los enlaces en línea dentro de un párrafo quedan fuera (excepción WCAG).
  const tactilesChicos: Hallazgo[] = [];
  const tactilesJustos: Hallazgo[] = [];
  if (opciones.movil) {
    const interactivos = visibles.filter((el) =>
      el.matches(
        "a[href],button,select,textarea,input:not([type='hidden']),[role='button'],[role='tab'],[role='link'],[role='checkbox'],[role='switch'],summary",
      ),
    );
    for (const el of interactivos) {
      if (el.tagName === "A" && estilo(el).display === "inline") continue;
      if ((el as HTMLButtonElement).disabled) continue;
      const r = el.getBoundingClientRect();
      const menor = Math.min(r.width, r.height);
      const hallazgo = { selector: selector(el), detalle: `${Math.round(r.width)}×${Math.round(r.height)} px «${textoDe(el) || el.getAttribute("aria-label") || ""}»` };
      if (menor < 24 && tactilesChicos.length < LIMITE) tactilesChicos.push(hallazgo);
      else if (menor < 44 && tactilesJustos.length < LIMITE) tactilesJustos.push(hallazgo);
    }
  }

  // 4) Texto recortado sin puntos suspensivos (advertencia).
  const textoRecortado: Hallazgo[] = [];
  for (const el of visibles) {
    const s = estilo(el);
    if (!/(hidden|clip)/.test(s.overflowX) || s.textOverflow === "ellipsis") continue;
    const h = el as HTMLElement;
    if (h.scrollWidth > h.clientWidth + 1 && h.clientWidth > 0 && textoDe(el).length > 0 && h.children.length === 0) {
      textoRecortado.push({ selector: selector(el), detalle: `muestra ${h.clientWidth} de ${h.scrollWidth} px «${textoDe(el)}»` });
      if (textoRecortado.length >= LIMITE) break;
    }
  }

  return { anchoVentana, desbordeHorizontal, cortados, textoChico, tactilesChicos, tactilesJustos, textoRecortado };
}
