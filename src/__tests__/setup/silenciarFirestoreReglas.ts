/**
 * Silencia el registro interno del SDK de Firestore durante las pruebas de
 * reglas.
 *
 * Por qué (30-dic-2026): cada escritura denegada a propósito imprime en stderr
 * el detalle completo de la evaluación de reglas («false for 'create' @ L…»).
 * Vitest guarda esa salida en memoria por prueba, y con cientos de casos de
 * ataque el proceso llegó al tope de memoria del runner de GitHub (heap out of
 * memory) aunque todas las pruebas pasaban. Las pruebas comprueban la
 * denegación con `assertFails`, así que ese texto no aporta nada.
 */
import { setLogLevel } from "firebase/firestore";

setLogLevel("silent");
