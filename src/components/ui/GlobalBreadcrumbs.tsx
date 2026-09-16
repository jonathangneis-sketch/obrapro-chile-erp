"use client";

import { usePathname } from "next/navigation";
import { Breadcrumbs } from "./Breadcrumbs";
import React from "react";

export function GlobalBreadcrumbs() {
  const pathname = usePathname();

  if (!pathname || pathname === "/dashboard") return null;

  const paths = pathname.split("/").filter(Boolean);

  const items = paths.map((path, index) => {
    const href = "/" + paths.slice(0, index + 1).join("/");
    // Formatear el label: reemplazar guiones por espacios y capitalizar
    let label = path.replace(/-/g, " ");
    label = label.charAt(0).toUpperCase() + label.slice(1);

    // Si es un ID de firebase (suele ser de 20 caracteres y alfanumérico) o un ID numérico,
    // podríamos mantenerlo o acortarlo, pero por ahora lo dejamos formateado
    if (label.length > 15 && !label.includes(" ")) {
      label = label.slice(0, 6) + "...";
    }

    return { label, href };
  });

  return (
    <div className="px-6 pt-6 pb-2 shrink-0">
      <Breadcrumbs items={items} />
    </div>
  );
}
