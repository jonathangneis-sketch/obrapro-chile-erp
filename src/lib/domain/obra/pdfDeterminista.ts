import { createHash } from "node:crypto";

/** Sustituye el ID aleatorio del trailer PDF por uno derivado del propio PDF. */
export function normalizarIdPdf(buffer: Buffer): Buffer {
  const contenido = buffer.toString("latin1");
  const patron = /\/ID\s*\[\s*<([0-9A-Fa-f]{32})>\s*<([0-9A-Fa-f]{32})>\s*\]/;
  if (!patron.test(contenido))
    throw new Error("El PDF no contiene un ID de trailer normalizable.");
  const sinId = contenido.replace(
    patron,
    "/ID [<00000000000000000000000000000000> <00000000000000000000000000000000>]",
  );
  const id = createHash("sha256")
    .update(Buffer.from(sinId, "latin1"))
    .digest("hex")
    .slice(0, 32)
    .toUpperCase();
  return Buffer.from(
    contenido.replace(patron, `/ID [<${id}> <${id}>]`),
    "latin1",
  );
}
