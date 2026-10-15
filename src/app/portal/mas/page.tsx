"use client";

/**
 * Portal del Trabajador — Más.
 *
 * Índice de todo lo que no tiene botón propio en la barra inferior. Sale de
 * `lib/portal/accesos.ts`, la misma lista que usa el menú de escritorio, así que
 * una página nueva del portal aparece acá sin tocar este archivo.
 */

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Aviso, CargandoPagina, FilaEnlace, Lista, PortalPagina, Seccion } from "@/components/portal/ui";
import { ICONO_ACCESO } from "@/components/portal/inicio/iconos";
import { usePortalSession } from "@/hooks/usePortalSession";
import { GRUPOS_ACCESO, accesosDeMas } from "@/lib/portal/accesos";

export default function MasPage() {
  const router = useRouter();
  const { user, cargando, salir } = usePortalSession();

  useEffect(() => {
    if (!cargando && !user) router.replace("/portal/login");
  }, [cargando, user, router]);

  if (cargando) return <CargandoPagina />;
  // El redirect vive en un efecto, no en el render: llamar a `router.replace`
  // durante el render actualiza otro componente mientras este se dibuja.
  if (!user) return null;

  const handleSalir = async () => {
    await salir();
    router.replace("/portal/login");
  };

  const accesos = accesosDeMas();
  const grupos = GRUPOS_ACCESO.map((g) => ({ ...g, items: accesos.filter((a) => a.grupo === g.grupo) }));

  return (
    <PortalPagina titulo="Más" descripcion={user.displayName ? `Sesión iniciada como ${user.displayName}.` : "Todo lo demás de tu portal."}>
      {grupos.map((g) => {
        const esCuenta = g.grupo === "cuenta";
        if (g.items.length === 0 && !esCuenta) return null;
        return (
          <Seccion key={g.grupo} titulo={g.titulo}>
            <Lista>
              {g.items.map((a) => (
                <FilaEnlace key={a.href} href={a.href} icono={ICONO_ACCESO[a.clave]} titulo={a.titulo} detalle={a.detalle} />
              ))}
              {esCuenta && (
                <FilaEnlace
                  icono={LogOut}
                  titulo="Cerrar sesión"
                  detalle="Sal del portal en este celular"
                  peligro
                  onClick={() => void handleSalir()}
                />
              )}
            </Lista>
          </Seccion>
        );
      })}

      <Aviso titulo="Cuida tu cuenta">
        ObraPro nunca te pedirá tu contraseña ni tu PIN de firma por correo, WhatsApp ni teléfono.
      </Aviso>
    </PortalPagina>
  );
}
