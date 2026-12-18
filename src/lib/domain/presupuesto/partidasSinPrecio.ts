/**
 * Partidas sin precio unitario: una partida con precio 0 (o vacío) suma $0 al
 * presupuesto, así que exportarlo sin avisar entrega un total más bajo que el real.
 */
export function contarPartidasSinPrecio(
  partidas: ReadonlyArray<{ precioUnitario?: unknown }>,
): number {
  let n = 0;
  for (const p of partidas) {
    const precio = Number(p.precioUnitario);
    if (!Number.isFinite(precio) || precio <= 0) n++;
  }
  return n;
}

/** "1 partida sin precio unitario" / "3 partidas sin precio unitario". */
export function textoPartidasSinPrecio(n: number): string {
  return `${n} ${n === 1 ? "partida sin precio unitario" : "partidas sin precio unitario"}`;
}
