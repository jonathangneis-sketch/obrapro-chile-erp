"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "obrapro:modo-terreno";

export function useModoTerreno() {
  const [esModoTerreno, setEsModoTerreno] = useState<boolean>(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const guardado = localStorage.getItem(STORAGE_KEY) === "1";
    setEsModoTerreno(guardado);
    if (guardado) {
      document.documentElement.setAttribute("data-modo", "terreno");
    }
  }, []);

  const alternarModoTerreno = useCallback(() => {
    setEsModoTerreno((prev) => {
      const nuevo = !prev;
      if (typeof document !== "undefined") {
        if (nuevo) {
          localStorage.setItem(STORAGE_KEY, "1");
          document.documentElement.setAttribute("data-modo", "terreno");
        } else {
          localStorage.removeItem(STORAGE_KEY);
          document.documentElement.removeAttribute("data-modo");
        }
      }
      return nuevo;
    });
  }, []);

  return { esModoTerreno, alternarModoTerreno };
}
