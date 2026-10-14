/**
 * Generador determinista de PDFs reales para los tests (sin librerías).
 * jsPDF produce ocasionalmente un xref que pdf.js 1.x (el de pdf-parse)
 * rechaza ("bad XRef entry"), lo que volvía flaky la prueba; este generador
 * calcula los offsets exactos.
 *
 * Cada página es una lista de líneas de texto (WinAnsi/latin1), o `null` para
 * una página sin texto (solo un rectángulo, como un plano escaneado).
 */
export function crearPdfReal(paginas: Array<string[] | null>): Buffer {
  const objetos: string[] = [];
  const n = paginas.length;
  // 1 = catálogo, 2 = páginas, 3 = fuente, luego (página, contenido) por página.
  objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const kids = paginas.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objetos[2] = `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`;
  objetos[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  paginas.forEach((lineas, i) => {
    const idPagina = 4 + i * 2;
    const idContenido = idPagina + 1;
    const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const flujo =
      lineas === null
        ? "0.5 w 50 500 300 200 re S"
        : `BT /F1 12 Tf 14 TL 50 750 Td ${lineas
            .map((l, j) => `${j === 0 ? "" : "T* "}(${esc(l)}) Tj`)
            .join(" ")} ET`;
    objetos[idPagina] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${idContenido} 0 R >>`;
    objetos[idContenido] = `<< /Length ${Buffer.byteLength(flujo, "latin1")} >>\nstream\n${flujo}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objetos.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, "latin1");
    pdf += `${id} 0 obj\n${objetos[id]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objetos.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objetos.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
