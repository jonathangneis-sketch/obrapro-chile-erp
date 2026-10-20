/**
 * Tamaños de pantalla que la auditoría revisa. Cubren lo que usa de verdad
 * un cliente de ObraPro: el celular del trabajador en obra (desde el más chico
 * que sigue en uso), la tablet del jefe de terreno y el notebook de oficina.
 *
 * Los móviles van con `isMobile` + `hasTouch`: así el navegador aplica el
 * viewport real del teléfono y los media queries de puntero táctil.
 */
export interface Dispositivo {
  nombre: string;
  width: number;
  height: number;
  movil: boolean;
  escala: number;
}

export const DISPOSITIVOS: Dispositivo[] = [
  { nombre: "movil-320-iphone-se", width: 320, height: 568, movil: true, escala: 2 },
  { nombre: "movil-360-android", width: 360, height: 800, movil: true, escala: 3 },
  { nombre: "movil-390-iphone", width: 390, height: 844, movil: true, escala: 3 },
  { nombre: "movil-430-iphone-max", width: 430, height: 932, movil: true, escala: 3 },
  { nombre: "tablet-768-vertical", width: 768, height: 1024, movil: true, escala: 2 },
  { nombre: "tablet-1024-horizontal", width: 1024, height: 768, movil: true, escala: 2 },
  { nombre: "notebook-1366", width: 1366, height: 768, movil: false, escala: 1 },
  { nombre: "escritorio-1920", width: 1920, height: 1080, movil: false, escala: 1 },
];
