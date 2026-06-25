export function exportarMemoriaPDF(tituloArchivo: string) {
  if (typeof window === "undefined") return; // SSR guard
  const elemento = document.querySelector('.planilla-container');
  if (!elemento) {
    alert('No se encontró la planilla para exportar.');
    return;
  }
  const titulo = document.title;
  document.title = tituloArchivo;
  window.print();
  document.title = titulo;
}
