import { useEffect, useState } from "react";

export function useDevice() {
  // Inicializamos en null para evitar el "Hydration Mismatch" de Next.js SSR
  const [device, setDevice] = useState({
    mobile: false,
    tablet: false,
    desktop: false, // Empezamos en false hasta que estemos seguros en el cliente
    touch: false,
    isClient: false, // Bandera para saber si ya estamos en el navegador
  });

  useEffect(() => {
    const update = () => {
      const width = window.innerWidth;
      const hasTouch = window.matchMedia("(pointer: coarse)").matches;

      setDevice({
        mobile: width < 768,
        tablet: width >= 768 && width < 1280,
        desktop: width >= 1280,
        touch: hasTouch,
        isClient: true,
      });
    };

    update();
    window.addEventListener("resize", update);

    return () => window.removeEventListener("resize", update);
  }, []);

  return device;
}
