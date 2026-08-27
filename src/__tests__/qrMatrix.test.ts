/**
 * Generador de códigos QR — pruebas contra vectores de referencia.
 *
 * Los vectores fijos (`hex`) NO se calcularon con esta implementación: salieron
 * de la librería `qrcode` de npm, una implementación independiente y
 * ampliamente usada de la ISO/IEC 18004. Comparar contra la propia salida solo
 * probaría que el código es consistente consigo mismo, incluso si estuviera mal.
 *
 * Los cinco casos cubren los tramos donde el algoritmo cambia de comportamiento:
 * versión 1 (sin patrones de alineación), UTF-8 multibyte, varios bloques de
 * corrección intercalados y versión >= 7 (que agrega los bits de versión).
 *
 * Durante el desarrollo esta comparación detectó dos errores reales que un test
 * de "no lanza excepción" no habría visto: el recorrido en zigzag saltaba mal la
 * columna del patrón de tiempo (dejaba la columna 0 sin escribir) y la tabla de
 * bloques de corrección del nivel H estaba desplazada. En ambos casos el QR se
 * generaba sin error y resultaba ilegible.
 */
import { describe, it, expect } from "vitest";
import {
  generarMatrizQR,
  matrizARectangulos,
  type NivelCorreccion,
} from "@/lib/utils/qrMatrix";

/** Convierte la matriz a la misma representación hex de los vectores. */
function matrizAHex(matriz: readonly (readonly boolean[])[]): string {
  return matriz
    .map((fila) => {
      const bits = fila.map((c) => (c ? "1" : "0")).join("");
      const relleno = bits + "0".repeat((4 - (bits.length % 4)) % 4);
      let hex = "";
      for (let i = 0; i < relleno.length; i += 4) {
        hex += parseInt(relleno.slice(i, i + 4), 2).toString(16);
      }
      return hex;
    })
    .join("");
}

const VECTORES = [
  {
    nombre: "url de verificación típica",
    texto: "https://obrapro.cl/portal/verificar/12345678-9_2026-08?c=A1B2-C3D4-E5F6-0789",
    nivel: "M" as NivelCorreccion,
    mascara: 4,
    tamano: 37,
    hex:
      "fea73c13f88225320a08ba5de79ae8ba9bb27ae8baccc172e88288526a08feaaaaabf800fd1520008bbc94d7c860462f" +
      "e9f0ce690152a088e9c5b370ffd2ee9778c17d2378c0565b4d5bf011a36589b0f6f8222a60c94ec995b07b30a934a0b5" +
      "427f8e30cb31fe2f400c97417d904e79a15df0f1031e1da8a28a94a278d19a2a3de00eb745f4002945e42670ea86fe1f" +
      "f0008d031890fea149aa90827ce6a8f8ba94254ff8ba5889f708ba408b9e4082404e06f0fe9fee8378",
  },
  {
    nombre: "un solo carácter (versión 1)",
    texto: "a",
    nivel: "L" as NivelCorreccion,
    mascara: 0,
    tamano: 21,
    hex:
      "fe5bf8827208badae8ba52e8ba2ae8820a08feabf800d800eff6202d22300be888d46220cf0aa800d558fe977882fdc0" +
      "bab768ba2230bac88882c230fecab8",
  },
  {
    nombre: "acentos y unicode (UTF-8 multibyte)",
    texto: "ñÁÉÍÓÚ üñ 你好 ✅",
    nivel: "Q" as NivelCorreccion,
    mascara: 3,
    tamano: 29,
    hex:
      "fe43a3f8828b9a08baeb7ae8ba4fb2e8ba2f62e882232a08feaaabf80047f800767d18300df2e6082b041a288cb08730" +
      "3266eab0746409a8ce31ef887483f0e00608eba0606c8d88ab17b48809500f006be0bfb0008ba888fe0b4ac8828428f0" +
      "ba463f90bae2fb50ba91cb8882e0cbb0fe358d10",
  },
  {
    nombre: "carga larga con varios bloques ECC",
    texto: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    nivel: "H" as NivelCorreccion,
    mascara: 7,
    tamano: 89,
    hex:
      "fed5ea06331f76aaaaabbf882b885c5265dd98e38e5208ba0cf17a6f0119471c742e8baa8c77e331a24555556ae8baf1" +
      "784f978d3bee38e52e8828e5ea89086b638e38d208feaaaaaaaaaaaaaaaaaabf80025d5e8a6258e2e38e3800126571bf" +
      "feacfbf8e38f9d8a46a15e1cce08b5555555e83fe77a2ab9a22271c71dd7000330e9df0fee4f8e38e33052973891ace5" +
      "dfaaaaab0c0ed0e87a8a872c251c71c7805251a1474f794fa71c7065824e347b902b7c02aaaaaa501b97aad8ec77968e" +
      "38e22c890de5cc53ca9afe71c71cc876e5e863b9306b555554f385da7d5f06225892e38e3858566571b57eacfb58e38f" +
      "9e0a46815e188e08b3555555e83fc53a28dda22271c71dd7000110e99d0dee49ce38e33072f31897ee85df8aaaab0c0d" +
      "d4e87aeaa12c253c71c7a07273c1456b194fe11c70618048547b94097c02aaaaaa102fd18adfcc3793ee38e2f8888fe3" +
      "cc89889ae271c708c86ae3ac7afd306eb55554ab858a1b1f8e4018a2e78e28d84fe733affae8fff8e38efe0ad6c71e00" +
      "a848c757555f6822c73e39598221b1a7140703d970c88d2dae618e39e9b06b753e8ae887c1caaabadc0e448c5ab2e34d" +
      "d51c704d204771c110ef194c071c71b18190547ee40939a8aaeaa0902a51aa93cc1790ee38e3f8881fe1ce098e9f0e71" +
      "e716486be38e187d542e9553d52385821d5876403ebae39e32d843e773367ac83f58e28e4e0ad6c532c0aa3f27554d5f" +
      "682ac71d4959c33bb1c71c07039970e52d2d9b798e3ce9b067753a22e881f74aaaaadc0e448c15d2e30af51c73cd204f" +
      "71c7fcef19b7071411b18150546ce4091370abaaa0902251a14bcc1abd6e28e3f888dfe139098eb836704716486fe39e" +
      "effd51d7f55555fb858a1d418e40afa2e38e38d84ae76a2afad856b8e38fae0a8ec5ba88aa2223555558e82fc70cafd9" +
      "db1ff1471bff030979763524993f9e38dcb06af53309e901766baaab740edc8c9fc2f386e90471d8204270dfdf6e1871" +
      "871c7019814045647c018b66aaaab59023d12140cd833f4e38e2508807e1a9198f303271c7034866e206fbfcd9551d55" +
      "548b85d28540efc0aff5e38e27d84f767a2d6ad852e8e38fe60a56d53b51aba27ad5554a682ed714b348cb1c31c71daf" +
      "030178f634ad192f8e38fcb06b74b3086911766aaaab7406c59c1fcaf286e91c71d82043e8cfdf779071871c70198149" +
      "dc647d898b66aaaab490a3c82140dd833f4e38e250841e71a9001f303271c70348936a86fa6dd9551555548b8cd21540" +
      "f6c0aff4e38e27d892fefa2fe35857f8e38ffe000ed53b89bba223555548e8fe4e14aad94b1eb1c71caf082078f78dad" +
      "19238e38e8b0ba6cb31ff11177eaaaaafc0bac9c1f63f286ab1c71c2b8ba78cfce6f9076c71c70c888215c6544898b2e" +
      "aaaaaf10fe482148d5833eae38e2810",
  },
  {
    nombre: "versión alta con bits de versión (v>=7)",
    texto: "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",
    nivel: "L" as NivelCorreccion,
    mascara: 2,
    tamano: 117,
    hex:
      "fe144b38e38e38e38e38e38e38a3f882c67dcf94e14f94f94f94f94fca08ba2cd0e53e5be53e53e53e53e53ae8baa419" +
      "38e18e38e38e38e38e38c2e8ba144b3fe59e38fb8e38bf8e38e2e882d67bd230f94f8c794fe2f94fb208feaaaaaaaaaa" +
      "aaaaaaaaaaaaaaabf8003cd0ea3c53e58f53e56253e53000fbbc193fe38e39fa0e3cbf8e38fd50fd044b2ce38e39630e" +
      "38a38e38e29827cf7bc994f9ce94f94df4f94f82103ca5d0e13e52e4be53e37e53e535e8bbbc593ee38fb9e38e38838e" +
      "38ffc87d058b3ce38eb9638e38a38e38e298a7cfbbc994f94e94e14ffcf94f82103ca5b0e13e53e4be5be56e53e535e8" +
      "abbddb3ea38e39e38e189b8e38ffc87d050d3ce38e39639e58ab8e38e298a7cfbfc9b4f95694f90ff5794f82103d24b0" +
      "e15e53ecbe53c57f53e535e0aa3d413ee38e3de38e38838e38ffc07d84073ce38e29638e38a38e38e298a7d3b5cd94f9" +
      "4c94f9cff4f94f82103caea8e13e53e2be52e57e53e535e8abb5613ce38e39e38bb8838e38ffc87c946f3ae38e39638e" +
      "b8a38e38e298975391c994f94e9cfb4ff4f94f821010aec0613e53e4ae55e57e53e535e8bf95283ee38e193b8e38838e" +
      "38ffc855d4363ce38e586b8e38a38e38e2989fd2314ff4f90ffcf957bef94f8f9018eee0e23e53c48e53ed6253e538e8" +
      "ba9608bea38e38abae38ab8e38fac858d076ba238e388bee28e38e38f8989fd0714bfcf94ffcb94ffef94f9f9019e8e1" +
      "650e53e5b673e53453e52a68b296083c3b8a385b8e38bf8e38fdc85dd6773f6b8e39638e38878e38f79897d4794a74fb" +
      "4fe4f94f42f94f929019eee9659e55e59653e43653e52a68b2f0181d238e383f8e39398e38fdc85db67f5ee38e39638e" +
      "38238e38f7981794790af5794fe6f94f82f94f9290d98ce9459ed3e59053e57453e52a68b330183d23ae383b8e389f8e" +
      "38fdc85c167f3ee2ee39638e38838e38f7981f3478caf4b94fe4f94fc2f94f9290d1ace8e59e73e59653e53453e52a68" +
      "b35019bd238e383b8e38bf8e38fdc858167ebee38e39638e38838e38f7981f5478caf4f14fe4f94fc2f94f9290d1c4e8" +
      "e59e43e59653e53453e52a683b501fbd2796383b8e38bf8e38fdc8141e7abee38639638e38838e38f79867547ec2f6f9" +
      "4fe5794fc2f94f929095dceef59853e596d3e53453e52a68dfd01fa7e38e38fb8e3abf8e38ffc8788e7ab6238e388a8e" +
      "3ea38e38e8988acdfecab4f8cfacf94beaf94f9a9038d46ee63e53648e53e72253e538e83fc03fbbe38e39fb8e38ff8e" +
      "38ffc8b9069abf238f39bb8e389f8e38fd98b64c7eccf4f94f64f14fa2f94f8790a554aee0fe53e4e643e56253e522e8" +
      "17c0b9b9838e38939678f58e38f248b90798bf238e39bb86389f8e38fd98b64d66ccf4f94764f96fa2f94f8788a55520" +
      "e0fe53f4e653856253e522e017c23db9838e22938e38f58e38f250b90214bf238e37bb8e389f8e38fd98b6477cccf4f9" +
      "4b64f8cfa2f94f8790a54f2ce0fe53e6e653656253e522e817ca4bb9838e38938c38ed8e38f248b91270bf238e39bb89" +
      "38978e38fd98964739ccd4f94f64fd4fa2f94f8790954f28e29e53e4e651e57253e522e817ea3a3fc38e78938e38f58e" +
      "38f248981229bb038e39bb8e389f8e38fd9896e6b8cef4f96f64f947a2f94f879095ae4960fe5384e653f56253e522e8" +
      "16efda39838e3893ce20f58e38f2489897693f238e383b8e309f8e38fd989fe2994fecf94ffcd94fbef94f8f9098a849" +
      "e63653e58e33e52253e538e81ae9da3ea38c38ab8e38ab8e38eac89891683a3388398b8e38e38e38f8989fe2994ff4fd" +
      "4ffcf94e3ef94f9f90952e49e2fe51e5e653e5c253e537e89729d27ce38e39e18e38a38e38eac855b7783d838e380d8e" +
      "39b58e38fa185284996f34794f30f94f9ef94f9590144a4982ff53e5c453e54253e537e89ea9d23ce24e39938e38a38e" +
      "38eac85557783c030e38538e38f58e38fa1852c499cfb4d94f1cf94fdef94f9590140a48e2fe33e5e653e56053e537e8" +
      "9e89d3bde38e39e38e38c58e38eac8551778bd838e38138e38b18e38fa1852fc994f34e14f3cf94f9cf94f9590147a49" +
      "e2fe5be5e653e54253e537e89e81d43ce18e39e38e38a38e38eac895177a3d859e38138e38b58e38fa184aec9b5730f9" +
      "4f3c794f9ef94f959038ea49eafc53e5e753e54253e537e88b09d43ce38e39e20e3ca38e38eac8b5177a2d838e38130e" +
      "38b58e38fa18aeec1b4f34f9cf3cf94d9ef94f959024eac9e2fe52e5e653e34253e537e86310743fe38fb9fb8e38bf8e" +
      "38efc8009f1a3e238eb98b8e38a38e38e898feedbb4eb4f94eace14faaf94f9a90826ae9e63e53e48e5be52253e528e8" +
      "ba90f63be38e39fb8e18ff8e38ffc8ba9f9e38e38e38e39e58e38e38f280baec2d4f94f95794f90f94f94f9a0082eb7b" +
      "e53e53ed3e53c53e53e525e0fe95f438e38e3ce38e38e38e38e7d0",
  },
];

describe("generarMatrizQR", () => {
  for (const caso of VECTORES) {
    it(`reproduce el vector de referencia: ${caso.nombre}`, () => {
      const matriz = generarMatrizQR(caso.texto, {
        nivel: caso.nivel,
        mascara: caso.mascara,
      });
      expect(matriz.length).toBe(caso.tamano);
      expect(matriz.every((fila) => fila.length === caso.tamano)).toBe(true);
      expect(matrizAHex(matriz)).toBe(caso.hex);
    });
  }

  it("elige la versión mínima que acomoda el texto", () => {
    expect(generarMatrizQR("a", { nivel: "L" }).length).toBe(21); // versión 1
    expect(generarMatrizQR("x".repeat(300), { nivel: "L" }).length).toBeGreaterThan(21);
  });

  it("un nivel de corrección más alto necesita más espacio", () => {
    const texto = "x".repeat(200);
    expect(generarMatrizQR(texto, { nivel: "H" }).length).toBeGreaterThan(
      generarMatrizQR(texto, { nivel: "L" }).length,
    );
  });

  it("es determinístico: dos llamadas idénticas dan la misma matriz", () => {
    const a = generarMatrizQR("https://obrapro.cl/x?c=1", { nivel: "M" });
    const b = generarMatrizQR("https://obrapro.cl/x?c=1", { nivel: "M" });
    expect(matrizAHex(a)).toBe(matrizAHex(b));
  });

  it("dibuja los tres patrones de búsqueda en las esquinas", () => {
    // Sin ellos ningún lector encuentra el código, por correctos que estén los datos.
    const m = generarMatrizQR("test", { nivel: "M" });
    const n = m.length;
    const esquinas: [number, number][] = [
      [0, 0],
      [0, n - 7],
      [n - 7, 0],
    ];
    for (const [fy, fx] of esquinas) {
      expect(m[fy][fx]).toBe(true); // borde exterior oscuro
      expect(m[fy + 1][fx + 1]).toBe(false); // anillo claro
      expect(m[fy + 3][fx + 3]).toBe(true); // centro oscuro
    }
  });

  it("rechaza un texto que no cabe ni en la versión 40", () => {
    expect(() => generarMatrizQR("a".repeat(5000), { nivel: "H" })).toThrow();
  });
});

describe("matrizARectangulos", () => {
  it("fusiona módulos contiguos sin alterar el dibujo", () => {
    const matriz = [
      [true, true, false, true],
      [false, false, false, false],
      [true, true, true, true],
    ];
    expect(matrizARectangulos(matriz)).toEqual([
      { x: 0, y: 0, ancho: 2 },
      { x: 3, y: 0, ancho: 1 },
      { x: 0, y: 2, ancho: 4 },
    ]);
  });

  it("reduce el número de nodos sin perder área dibujada", () => {
    const matriz = generarMatrizQR(
      "https://obrapro.cl/portal/verificar/12345678-9_2026-08?c=A1B2-C3D4-E5F6-0789",
      { nivel: "M" },
    );
    const modulosOscuros = matriz.flat().filter(Boolean).length;
    const rects = matrizARectangulos(matriz);
    expect(rects.length).toBeLessThan(modulosOscuros);
    expect(rects.reduce((suma, r) => suma + r.ancho, 0)).toBe(modulosOscuros);
  });
});
