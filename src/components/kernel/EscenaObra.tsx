/**
 * Escena de fondo del panel (1-ene-2027, pedido del dueño: «imagen completa»,
 * «luz ambiental»). Al abrir ObraPro se está dentro de una obra, no frente a una
 * planilla: la foto ocupa toda la ventana y todo lo demás flota encima en vidrio.
 *
 * Dos capas, sin JavaScript:
 *  · `escena-obra__foto`: la obra (de día en el tema claro, de noche en el oscuro).
 *  · `escena-obra__luz`: la luz ambiental: velo que deja ver la escena arriba,
 *    donde va el dato principal, y la apaga hacia abajo, donde va la lectura;
 *    más la luz cálida de la propia foto.
 *
 * Los valores viven en `shell.css` (bloque «Escena»). Con modo terreno,
 * contraste alto, «reducir transparencia» o al imprimir no se dibuja: vuelve el
 * fondo liso, que es lo que se lee a pleno sol.
 *
 * Fotos: `public/escena/obra-dia.webp` y `obra-noche.webp`, hechas a partir de
 * `public/images/construction-bg.jpg`, imagen propia del repositorio.
 */
export function EscenaObra() {
  return (
    <div aria-hidden="true" className="escena-obra" data-escena-obra>
      <div className="escena-obra__foto" />
      <div className="escena-obra__luz" />
    </div>
  );
}
