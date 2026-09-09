import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function validarRut(rut: string): boolean {
  // Remueve puntos y formatea. Asume que viene con guión.
  const cleanRut = rut.replace(/\./g, "").toUpperCase();
  if (!/^[0-9]+-[0-9K]$/.test(cleanRut)) return false;
  
  const [cuerpo, dv] = cleanRut.split("-");
  let suma = 0;
  let multiplo = 2;
  
  for (let i = 1; i <= cuerpo.length; i++) {
    const index = multiplo * parseInt(cuerpo.charAt(cuerpo.length - i));
    suma += index;
    if (multiplo < 7) { multiplo += 1; } else { multiplo = 2; }
  }
  
  const dvEsperado = 11 - (suma % 11);
  const dvActual = dvEsperado === 11 ? "0" : dvEsperado === 10 ? "K" : dvEsperado.toString();
  return dvActual === dv;
}

export function formatearRut(rut: string): string {
  const actual = rut.replace(/^0+/, "").replace(/[^0-9kK]+/g, "").toUpperCase();
  if (actual.length <= 1) return actual;
  const cuerpo = actual.slice(0, -1);
  const dv = actual.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + dv;
}