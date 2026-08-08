const fs = require('fs');
const path = require('path');

const targetPath = path.join('c:', 'Estudios MVP', 'src', 'lib', 'engines', 'cubicacionEngine.ts');
let content = fs.readFileSync(targetPath, 'utf8');

const newPlantillas = `
  traslapes: {
    id: "traslapes", nombre: "Traslapes", icono: "🔗", unidadResultado: "ml", descripcionResultado: "Longitud extra",
    campos: [
      { key: "diametro", label: "Diámetro", tipo: "enum", opciones: OPC_DIAMETRO },
      { key: "cantidad", label: "Cant. Empalmes", tipo: "numero" }
    ]
  },
  recubrimientos: {
    id: "recubrimientos", nombre: "Recubrimientos", icono: "🛡", unidadResultado: "m2", descripcionResultado: "Área recubierta",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" },
      { key: "espesor", label: "Espesor (cm)", tipo: "numero" }
    ]
  },
  ceramica: {
    id: "ceramica", nombre: "Cerámica", icono: "🔳", unidadResultado: "m2", descripcionResultado: "Área + 10% merma",
    campos: [
      { key: "largo", label: "Largo (m)", tipo: "numero" },
      { key: "ancho", label: "Ancho (m)", tipo: "numero" }
    ]
  },
  metalcon: {
    id: "metalcon", nombre: "Metalcon", icono: "🏗", unidadResultado: "ml", descripcionResultado: "Perfilería",
    campos: [
      { key: "largo", label: "Largo Total (m)", tipo: "numero" }
    ]
  },
  piso_flotante: {
    id: "piso_flotante", nombre: "Piso Flotante", icono: "🪵", unidadResultado: "m2", descripcionResultado: "Piso",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" }
    ]
  },
  pastelones: {
    id: "pastelones", nombre: "Pastelones", icono: "🟫", unidadResultado: "m2", descripcionResultado: "Pavimento exterior",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" }
    ]
  },
  tabiqueria: {
    id: "tabiqueria", nombre: "Tabiquería", icono: "🧱", unidadResultado: "m2", descripcionResultado: "Muros livianos",
    campos: [
      { key: "largo", label: "Largo (m)", tipo: "numero" },
      { key: "alto", label: "Alto (m)", tipo: "numero" }
    ]
  },
  radier: {
    id: "radier", nombre: "Radier", icono: "⬜", unidadResultado: "m3", descripcionResultado: "Hormigón radier",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" },
      { key: "espesor", label: "Espesor (cm)", tipo: "numero" }
    ]
  },
  presupuesto: {
    id: "presupuesto", nombre: "Presupuesto", icono: "💰", unidadResultado: "un", descripcionResultado: "Presupuesto",
    campos: [
      { key: "monto", label: "Monto", tipo: "numero" }
    ]
  },
  verificador: {
    id: "verificador", nombre: "Verificador", icono: "✅", unidadResultado: "un", descripcionResultado: "Validación",
    campos: [
      { key: "monto", label: "Monto Neto", tipo: "numero" }
    ]
  },
  comparador: {
    id: "comparador", nombre: "Comparador", icono: "⚖", unidadResultado: "un", descripcionResultado: "Comparativa",
    campos: [
      { key: "montoA", label: "Monto A", tipo: "numero" },
      { key: "montoB", label: "Monto B", tipo: "numero" }
    ]
  }
`;

const newCases = `
    case "traslapes": {
      const cant = n(campos, "cantidad");
      const diam = s(campos, "diametro");
      resultado = {
        cantidadNeta: cant, unidad: "un", mermaFactor: 1, cantidadConMerma: cant, insumos: [], nota: "Traslapes A/B/C"
      };
      break;
    }
    case "recubrimientos": {
      const area = n(campos, "area");
      resultado = {
        cantidadNeta: area, unidad: "m2", mermaFactor: 1, cantidadConMerma: area, insumos: [], nota: "Recubrimiento"
      };
      break;
    }
    case "ceramica": {
      const area = n(campos, "largo") * n(campos, "ancho");
      resultado = {
        cantidadNeta: area, unidad: "m2", mermaFactor: 1.1, cantidadConMerma: r2(area * 1.1),
        insumos: [
          { material: "Cerámica", cantidad: r2(area * 1.1), unidad: "m2" },
          { material: "Adhesivo Cerámico", cantidad: Math.ceil(area * 4 / 25), unidad: "saco" }
        ],
        nota: "Muros/Pisos"
      };
      break;
    }
    case "metalcon": {
      const largo = n(campos, "largo");
      resultado = { cantidadNeta: largo, unidad: "ml", mermaFactor: 1.05, cantidadConMerma: r2(largo * 1.05), insumos: [], nota: "Metalcon" };
      break;
    }
    case "piso_flotante": {
      const area = n(campos, "area");
      resultado = { cantidadNeta: area, unidad: "m2", mermaFactor: 1.1, cantidadConMerma: r2(area * 1.1), insumos: [], nota: "Piso" };
      break;
    }
    case "pastelones": {
      const area = n(campos, "area");
      resultado = { cantidadNeta: area, unidad: "m2", mermaFactor: 1.05, cantidadConMerma: r2(area * 1.05), insumos: [], nota: "Pastelones" };
      break;
    }
    case "tabiqueria": {
      const area = n(campos, "largo") * n(campos, "alto");
      resultado = { cantidadNeta: area, unidad: "m2", mermaFactor: 1.05, cantidadConMerma: r2(area * 1.05), insumos: [], nota: "Tabiquería" };
      break;
    }
    case "radier": {
      const vol = r2(n(campos, "area") * (n(campos, "espesor") / 100));
      resultado = { cantidadNeta: vol, unidad: "m3", mermaFactor: 1.05, cantidadConMerma: r2(vol * 1.05), insumos: [], nota: "Radier" };
      break;
    }
    case "presupuesto": {
      const monto = n(campos, "monto");
      resultado = { cantidadNeta: monto, unidad: "un", mermaFactor: 1, cantidadConMerma: monto, insumos: [], nota: "Presupuesto" };
      break;
    }
    case "verificador": {
      const monto = n(campos, "monto");
      resultado = { cantidadNeta: monto, unidad: "un", mermaFactor: 1, cantidadConMerma: monto, insumos: [], nota: "Verificador" };
      break;
    }
    case "comparador": {
      const monto = n(campos, "montoA");
      resultado = { cantidadNeta: monto, unidad: "un", mermaFactor: 1, cantidadConMerma: monto, insumos: [], nota: "Comparador" };
      break;
    }
`;

// Inject into PLANTILLAS
content = content.replace(
  '  obras_hidraulicas: {\r\n    id: "obras_hidraulicas"',
  newPlantillas + ',\n  obras_hidraulicas: {\r\n    id: "obras_hidraulicas"'
);
content = content.replace(
  '  obras_hidraulicas: {\n    id: "obras_hidraulicas"',
  newPlantillas + ',\n  obras_hidraulicas: {\n    id: "obras_hidraulicas"'
);

// Inject into calcularLineaEspecializada (before default:)
content = content.replace(
  '    default: {\r\n      resultado = {',
  newCases + '\n    default: {\r\n      resultado = {'
);
content = content.replace(
  '    default: {\n      resultado = {',
  newCases + '\n    default: {\n      resultado = {'
);

fs.writeFileSync(targetPath, content, 'utf8');
console.log("Injected engines successfully.");
