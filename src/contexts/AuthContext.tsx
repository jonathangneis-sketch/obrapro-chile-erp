"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  debeBorrarSesionServidor,
  debeSincronizarSesion,
  escribirMarcaSesion,
  escribirSyncSesion,
  huellaToken,
  publicarSesion,
  leerSyncSesion,
} from "@/lib/auth/marcaSesionServidor";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  getRedirectResult,
  signInAnonymously,
  signOut as firebaseSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { pedirCorreoVerificacion, restablecerConFirebase } from "@/lib/auth/correosCuentaCliente";
import {
  credencialGoogleDeError,
  vincularCredencialGoogle,
  type CredencialGooglePendiente,
} from "@/lib/auth/google";
import { auth, googleProvider, db } from "@/lib/firebase";
import { organizacionService } from "@/lib/services/organizacionService";
import { clearOfflineQueue } from "@/lib/services/offlineQueueService";
import { toast } from "sonner";
import { clearActiveProject } from "@/lib/utils/storage";
import { ensureOrgClaim } from "@/lib/auth/claimEmpresa";
import { orgPersonalId } from "@/types/organizacion";
import type { SesionActiva } from "@/types/organizacion";
import type { RolObrasPro } from "@/types/core";
import { esRolValido } from "@/lib/domain/rbac/permissions";
import { errorRequiereMfa } from "@/lib/auth/mfaTotp";
import { esSesionInvitada, PREFIJO_UID_INVITADO } from "@/lib/auth/sesionInvitada";

/**
 * ObraPro Chile — AuthContext
 *
 * Fuente única de la verdad para el estado de sesión.
 * Proveedores soportados:
 *   1. Google OAuth 2.0 (recomendado para usuarios con cuenta)
 *   2. Firebase Anonymous Auth (modo invitado — UID real, sin datos personales)
 *
 * Cookies de sesión: se setean/borran via /api/auth/session (HttpOnly, Secure).
 * La cookie __session contiene el Firebase ID Token real, verificado con JWKS de Google.
 */

interface AuthContextType {
  user: User | null;
  /**
   * Sesión multi-tenant resuelta: { uid, organizationId, rol }.
   * null mientras carga o sin sesión. La tenancy del sistema se basa en
   * `sesion.organizationId`, NUNCA en `user.uid` (PLAN_EJECUCION_FASE1 §1).
   */
  sesion: SesionActiva | null;
  /** La ficha de la cuenta no se pudo leer. `sesion` es null, pero NO significa "sin empresa". */
  fallaLecturaCuenta: boolean;
  loading: boolean;
  isAnonymous: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signInWithEmail: (
    email: string,
    pass: string,
  ) => Promise<{
    googleVinculado: boolean;
    googlePendiente: boolean;
    sesionServidor: boolean;
  }>;
  /** Fuerza la emisión de la cookie `__session` y confirma si quedó lista. */
  sincronizarSesionServidor: () => Promise<boolean>;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  /**
   * Cierra sesión y borra del equipo la copia local de datos.
   * Sin señal y con cambios sin enviar, avisa y no cierra salvo
   * `aunConPendientes: true` (lo que hace el botón «Cerrar igual» del aviso).
   */
  signOut: (opciones?: { aunConPendientes?: boolean }) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

/**
 * Setea o borra la cookie __session enviando el Firebase ID Token real al servidor.
 * El servidor verifica el JWT contra la JWKS de Google antes de setear la cookie.
 *
 * `forzar` borra aunque la marca diga que no hay sesión (cierre de sesión explícito).
 */
async function setSessionCookie(
  user: User | null,
  { forzar = false }: { forzar?: boolean } = {},
): Promise<boolean> {
  try {
    if (user === null) {
      if (!debeBorrarSesionServidor({ forzar })) return true;
      const res = await fetch("/api/auth/session", { method: "DELETE" });
      escribirMarcaSesion(false);
      escribirSyncSesion(null);
      return res.ok;
    }
    const idToken = await user.getIdToken();
    if (!idToken) return true; // Demo stub sin token real — no hay cookie que setear
    const huella = await huellaToken(idToken);
    if (
      !forzar &&
      !debeSincronizarSesion(
        huella,
        window.location.pathname,
        Date.now(),
        leerSyncSesion(),
      )
    ) {
      return true;
    }
    return await publicarSesion(idToken, huella);
  } catch {
    // Non-fatal: el proxy revalidará en la próxima request.
    // Quien necesita la cookie para navegar (login) recibe `false` y no navega.
    return false;
  }
}

/** Deja el token y la cookie del servidor con la empresa y el rol vigentes. */
async function prepararToken(user: User, organizationId: string): Promise<void> {
  if (await ensureOrgClaim(user, organizationId)) await setSessionCookie(user);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [sesion, setSesion] = useState<SesionActiva | null>(null);
  const [fallaLecturaCuenta, setFallaLecturaCuenta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFirebaseConfigured =
    !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY && !!auth.app;
  // Fail-closed (mejor práctica de seguridad, jul-2026): el modo demo —que
  // concede una sesión sin backend real— SOLO se permite fuera de producción.
  // Si en un despliegue de producción faltara la config de Firebase (error de
  // despliegue), la app NO debe caer silenciosamente en demo concediendo acceso
  // a cualquiera: debe fallar fuerte. En ese caso allowDemoMode=false y el login
  // procede al Firebase real, que lanza error → sesión denegada (fail-closed).
  const allowDemoMode =
    !isFirebaseConfigured && process.env.NODE_ENV !== "production";
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  /**
   * Credencial de Google pendiente cuando Firebase responde
   * `auth/account-exists-with-different-credential`: ese correo ya tiene una
   * cuenta con contraseña y Firebase no permite dos cuentas para el mismo
   * email. Se guarda para vincularla en cuanto el usuario ingrese su
   * contraseña, sin obligarlo a repetir el flujo de Google.
   */
  const credencialGooglePendiente =
    useRef<CredencialGooglePendiente | null>(null);
  /**
   * Correo al que pertenece esa credencial. Solo se vincula si el usuario
   * inicia sesión con el MISMO correo: vincular la cuenta de Google de una
   * persona a la cuenta de otra sería un error difícil de detectar.
   */
  const emailGooglePendiente = useRef<string | null>(null);

  useEffect(() => {
    if (sesion) {
      import("@sentry/nextjs").then((Sentry) => {
        Sentry.setUser({
          id: sesion.uid,
          empresaId: sesion.organizationId,
          rol: sesion.rolTenancy,
        });
      });
    } else {
      import("@sentry/nextjs").then((Sentry) => {
        Sentry.setUser(null);
      });
    }
  }, [sesion]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      console.warn(
        "[AuthContext] Firebase no configurado — modo degradado sin sesión.",
      );
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }

    const timeout = setTimeout(() => {
      console.warn("[AuthContext] Firebase auth timeout — desbloqueando UI.");
      setLoading(false);
    }, 5000);

    // Procesar resultado de redirección si viene de signInWithRedirect
    getRedirectResult(auth)
      .then((result)=>{if(result?.user){return result.user.getIdToken(true);}})
      .catch(()=>{});

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      clearTimeout(timeout);

      setUser((prevUser) => {
        // Evitar que Firebase borre el usuario demo local si la API key es inválida
        if (prevUser?.uid?.startsWith(PREFIJO_UID_INVITADO) && currentUser === null) {
          return prevUser;
        }
        return currentUser;
      });

      // Sincronizar cookie HttpOnly via servidor con token real
      void setSessionCookie(currentUser);

      setFallaLecturaCuenta(false);

      // Resolver organización (multi-tenant)
      if (currentUser) {
        setLoading(true); // Marcar como cargando mientras se resuelve la sesión

        // Si es invitado o demo, usamos el flujo efímero local
        if (esSesionInvitada(currentUser)) {
          organizacionService
            .asegurarOrgPersonal(currentUser)
            .then(async (s) => {
              // Setear el JWT claim también para usuarios anónimos; sin él
              // las Firestore Rules bloquean todas las consultas del dashboard.
              await prepararToken(currentUser, s.organizationId);
              setSesion(s);
              setLoading(false);
            })
            .catch(() => {
              setSesion(null);
              setLoading(false);
            });
        } else {
          // Usuarios reales: resolver organización y GARANTIZAR el custom claim
          // de tenancy antes de exponer la sesión (Rules v2 lo exigen).
          import("firebase/firestore").then(({ doc, getDoc }) => {
            /**
             * ⚠ FIX CRÍTICO (22-jul-2026) — split-brain users/ vs usuarios/
             *
             * La migración RBAC cambió esta LECTURA de `users` a `usuarios`,
             * pero las ESCRITURAS siguen en `users` (AuthRepository al
             * registrarse, onboarding, perfil, temas, offlineQueue…).
             * Resultado: la app creaba al usuario en `users/` y lo buscaba en
             * `usuarios/` → no lo encontraba → setSesion(null) → "Tu cuenta no
             * tiene empresa asociada", sin permisos y con el menú vacío, aunque
             * su organización y proyectos existían intactos en Firestore.
             *
             * Puente de compatibilidad: se prefiere `usuarios/{uid}` (destino
             * de la migración) y se cae a `users/{uid}` (hogar actual real).
             * Así ningún usuario pierde su empresa mientras se unifican las
             * escrituras en un solo hogar (deuda pendiente, ver DATA_MODEL).
             */
            const cargarDocUsuario = async () => {
              const canonico = await getDoc(
                doc(db, "usuarios", currentUser.uid),
              );
              if (canonico.exists()) return canonico;
              return getDoc(doc(db, "users", currentUser.uid));
            };

            cargarDocUsuario()
              .then(async (userDoc) => {
                // ── Helpers RBAC unificado ─────────────────────────────────────
                /**
                 * Deriva el rolTenancy del mapa members de la organización.
                 * El doc `usuarios/{uid}` puede tener un organizationId distinto
                 * al org_{uid} si el usuario fue invitado a una empresa.
                 */
                const resolveRolTenancy = (
                  orgId: string,
                  uid: string,
                  orgData?: Record<string, unknown>,
                ): "owner" | "editor" | "lector" => {
                  if (!orgData) return "owner";
                  const members = orgData.members as
                    Record<string, string> | undefined;
                  const rolRaw = members?.[uid];
                  if (
                    rolRaw === "owner" ||
                    rolRaw === "editor" ||
                    rolRaw === "lector"
                  ) {
                    return rolRaw;
                  }
                  return "owner"; // fallback seguro: dueño de org personal
                };

                /**
                 * Deriva rolAplicacion desde el campo `usuarios/{uid}.rolAplicacion`.
                 * Si no existe (usuarios legacy), mapea desde rolTenancy.
                 */
                const resolveRolAplicacion = (
                  firestoreRol: string | undefined,
                  rolTenancy: "owner" | "editor" | "lector",
                ): RolObrasPro => {
                  // `firestoreRol as RolObrasPro` no validaba nada: `RolObrasPro`
                  // es un tipo y desaparece al compilar. Si el documento traía un
                  // valor que no está en la lista —un rol legacy, minúsculas, un
                  // typo— se adoptaba tal cual, `PERMISSIONS[x].includes(rol)`
                  // fallaba para TODOS los módulos, y el dueño de la organización
                  // se quedaba con el menú vacío sin ninguna pista del porqué.
                  // Ahora un valor inválido cae al rol derivado de la tenencia,
                  // igual que un usuario sin el campo.
                  if (esRolValido(firestoreRol)) return firestoreRol;
                  if (firestoreRol) {
                    console.warn(
                      `[AuthContext] rolAplicacion "${firestoreRol}" no es un rol válido; ` +
                        `se usa el derivado de la tenencia ("${rolTenancy}").`,
                    );
                  }
                  // Fallback para usuarios sin rolAplicacion en Firestore
                  if (rolTenancy === "owner") return "SUPER_ADMIN";
                  if (rolTenancy === "editor") return "ADMIN";
                  return "CLIENTE";
                };

                if (userDoc.exists() && userDoc.data()?.organizationId) {
                  // Empresa configurada (personal o compartida vía invitación).
                  const organizationId = userDoc.data()
                    .organizationId as string;
                  await prepararToken(currentUser, organizationId);

                  // Leer org para extraer rolTenancy real del mapa members
                  let rolTenancy: "owner" | "editor" | "lector" = "owner";
                  try {
                    const orgSnap = await getDoc(
                      doc(db, "organizaciones", organizationId),
                    );
                    rolTenancy = resolveRolTenancy(
                      organizationId,
                      currentUser.uid,
                      orgSnap.data() as Record<string, unknown> | undefined,
                    );
                  } catch {
                    /* no-op: usa fallback owner */
                  }

                  const rolAplicacion = resolveRolAplicacion(
                    userDoc.data().rolAplicacion as string | undefined,
                    rolTenancy,
                  );

                  setSesion({
                    uid: currentUser.uid,
                    organizationId,
                    rolTenancy,
                    rolAplicacion,
                    /** @deprecated */ rol: rolTenancy,
                  });
                } else if (userDoc.exists()) {
                  // Doc sin organizationId → migración lazy a org personal (Fase 1→2).
                  const organizationId = orgPersonalId(currentUser.uid);
                  await prepararToken(currentUser, organizationId);
                  const rolAplicacion = resolveRolAplicacion(
                    userDoc.data().rolAplicacion as string | undefined,
                    "owner",
                  );
                  setSesion({
                    uid: currentUser.uid,
                    organizationId,
                    rolTenancy: "owner",
                    rolAplicacion,
                    /** @deprecated */ rol: "owner",
                  });
                } else {
                  // Sin doc → forzará onboarding (crear / unirse a organización).
                  setSesion(null);
                }
                setLoading(false);
              })
              .catch(() => {
                /**
                 * ⚠ CORREGIDO 28-ago-2026 — esto concedía
                 * `rolAplicacion: "SUPER_ADMIN"` cada vez que fallaba la
                 * lectura de `usuarios/{uid}`. Un fallo de lectura otorgaba
                 * el rol máximo: falla ABIERTA, exactamente al revés de lo
                 * que debe hacer un control de acceso.
                 *
                 * Y no era un caso raro. Las reglas dicen
                 * `allow read: if isSelf(uid)`, e `isSelf` pasa por `isAuth()`,
                 * que excluye las cuentas del Portal del Trabajador. Es decir:
                 * para un trabajador que iniciara sesión en el login del ERP
                 * —misma cuenta, mismo proyecto Firebase— esa lectura fallaba
                 * SIEMPRE, y el camino determinista terminaba acá,
                 * entregándole una sesión de administrador.
                 *
                 * Ahora falla cerrada. Sin ficha de usuario legible no hay
                 * sesión: es preferible que el usuario reintente a que el
                 * sistema invente permisos que nadie le dio.
                 */
                console.warn(
                  "[AuthContext] No se pudo leer la ficha de usuario. No se crea sesión.",
                );
                setFallaLecturaCuenta(true);
                setSesion(null);
                setLoading(false);
              });
          });
        }
      } else {
        setSesion(null);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInWithGoogle = async () => {
    setError(null);
    try {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        if (cred.user) {
          // Fuerza el refresco del token para inyectar claims (como organizationId) actualizados
          await cred.user.getIdToken(true);
        }
        return;
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? (err as { code: string }).code
            : undefined;

        /**
         * El correo de Google ya existe como cuenta con contraseña. Firebase
         * no permite dos cuentas para el mismo email, así que hay que vincular
         * el proveedor. Guardamos la credencial para vincularla en cuanto el
         * usuario escriba su contraseña en este mismo formulario: así no tiene
         * que repetir el flujo de Google ni crear otra cuenta.
         */
        if (code === "auth/account-exists-with-different-credential") {
          const pendiente = credencialGoogleDeError(err);
          if (pendiente) {
            credencialGooglePendiente.current = pendiente;
            emailGooglePendiente.current = pendiente.email;
          }
        }

        // Para estos códigos, reintentar con redirect
        if (
          code === "auth/popup-blocked" ||
          code === "auth/cancelled-popup-request" ||
          code === "auth/web-storage-unsupported"
        ) {
          const { signInWithRedirect } = await import("firebase/auth");
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        if (code === "auth/popup-closed-by-user") {
          return;
        }
        throw err;
      }
    } catch (err: unknown) {
      console.error("[AuthContext] Error en Google Sign-In:", err);
      setError("No se pudo iniciar sesión con Google. Intenta nuevamente.");
      throw err;
    }
  };

  /**
   * Modo Invitado con degradación elegante.
   * Jerarquía: Firebase Anonymous Auth (token real) → fallback demo local si Firebase no disponible.
   * NOTA: El modo demo local no puede acceder al dashboard — no genera token JWT válido.
   */
  const signInAsGuest = async () => {
    setError(null);

    const FIREBASE_CONFIG_ERRORS = new Set([
      "auth/api-key-not-valid.-please-pass-a-valid-api-key.",
      "auth/api-key-not-valid",
      "auth/invalid-api-key",
      "auth/app-not-authorized",
      "auth/operation-not-allowed",
      "auth/admin-restricted-operation",
      "auth/quota-exceeded",
      "auth/network-request-failed",
    ]);

    const activateDemoSession = (reason: string) => {
      const guestUid = `demo-${Date.now()}`;
      console.warn(
        `[AuthContext] Modo demo activado (${reason}). Firebase no disponible. El dashboard no estará accesible.`,
      );
      // Stub mínimo que satisface el contrato de User sin exponer métodos que lancen excepciones
      const demoUser: Pick<
        User,
        "uid" | "isAnonymous" | "displayName" | "email"
      > & {
        getIdToken: () => Promise<string>;
      } = {
        uid: guestUid,
        isAnonymous: true,
        displayName: "Invitado",
        email: null,
        getIdToken: async () => "", // Sin token real — el dashboard quedará bloqueado por el proxy
      };
      setUser(demoUser as unknown as User);
      void organizacionService
        .asegurarOrgPersonal({
          uid: guestUid,
          displayName: "Invitado",
          isAnonymous: true,
        })
        .then((s) => setSesion(s));
      // Seteamos una cookie básica para que el proxy permita el acceso
      document.cookie = "guest_session=true; path=/";
    };

    // Con Firebase configurado (siempre en producción), una sesión demo
    // "local" no sirve: no trae token y el proxy la manda de vuelta a /login.
    // Antes el botón quedaba mudo (solo un console.warn). Ahora el error sube
    // al login con un mensaje que la persona entiende.
    const DEMO_NO_DISPONIBLE =
      "El entorno de demostración no está disponible en este momento. Crea una cuenta gratis o escríbenos para una demo guiada.";

    if (!isFirebaseConfigured) {
      if (process.env.NODE_ENV !== "production") {
        activateDemoSession("Firebase no configurado");
        return;
      }
      throw new Error(DEMO_NO_DISPONIBLE);
    }

    try {
      await signInAnonymously(auth);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? "";
      if (!FIREBASE_CONFIG_ERRORS.has(code)) {
        console.error("[AuthContext] Error inesperado en modo invitado:", err);
      } else {
        console.warn(`[AuthContext] Demo no disponible (${code}).`);
      }
      throw new Error(DEMO_NO_DISPONIBLE);
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    setError(null);
    try {
      if (allowDemoMode) {
        console.warn(
          "[AuthContext] Modo demo activado (Login por email simulado).",
        );
        const demoUser = {
          uid: `demo-local-${Date.now()}`,
          isAnonymous: false,
          displayName: email.split("@")[0],
          email: email,
          getIdToken: async () => "",
        };
        setUser(demoUser as unknown as User);
        return {
          googleVinculado: false,
          googlePendiente: false,
          sesionServidor: true,
        };
      }
      await signInWithEmailAndPassword(auth, email, pass);

      /**
       * Se espera la cookie `__session` ANTES de devolver el control. Antes el
       * login navegaba a /dashboard mientras `onAuthStateChanged` todavía
       * emitía la cookie: si el proxy llegaba primero, devolvía a /login y el
       * efecto de esa pantalla volvía a mandar a /dashboard, en bucle. Con 10
       * solicitudes por minuto en `/api/auth/*` y `/login`, ese bucle además
       * agotaba el límite y dejaba el acceso roto hasta esperar.
       */
      const sesionServidor = auth.currentUser
        ? await setSessionCookie(auth.currentUser, { forzar: true })
        : false;

      /**
       * Si veníamos de un intento con Google sobre un correo que ya tiene
       * contraseña, este es el momento de vincular ambos proveedores. El
       * helper solo vincula cuando el correo coincide y nunca lanza: si falla,
       * el ingreso con contraseña igual se completa.
       */
      const resultado = auth.currentUser
        ? await vincularCredencialGoogle(
            auth.currentUser,
            credencialGooglePendiente.current,
            email,
          )
        : { vinculado: false, pendiente: false };
      credencialGooglePendiente.current = null;
      emailGooglePendiente.current = null;

      return {
        googleVinculado: resultado.vinculado,
        googlePendiente: resultado.pendiente,
        sesionServidor,
      };
    } catch (err: unknown) {
      /**
       * Segundo factor (Parte C, punto 4). Si el rol exige MFA y la cuenta lo
       * tiene enrolado, Firebase no completa el login: devuelve
       * `auth/multi-factor-auth-required` con un resolver. Cuando el
       * interruptor está apagado (`NEXT_PUBLIC_MFA_TOTP` sin poner) esta rama
       * no se activa nunca. Se re-lanza el error para que la pantalla de login
       * lo detecte con `errorRequiereMfa` y muestre el paso del código.
       *
       * No distinguir "usuario no existe" de "contraseña incorrecta": revelar
       * cuál de las dos cosas falló permite enumerar correos registrados.
       */
      console.warn(
        "[AuthContext] Error en Email Sign-In:",
        (err as Error)?.message || err,
      );
      if (errorRequiereMfa(err)) {
        setError("Ingresa el código de tu aplicación de autenticación.");
        throw err;
      }
      const code = (err as { code?: string })?.code ?? "";
      let errMsg = "Correo o contraseña incorrectos.";
      if (code === "auth/too-many-requests")
        errMsg =
          "Demasiados intentos. Espera unos minutos antes de volver a intentar.";
      if (code === "auth/user-disabled")
        errMsg = "Esta cuenta ha sido deshabilitada. Contacta a soporte.";
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const signUpWithEmail = async (email: string, pass: string, name: string) => {
    setError(null);
    try {
      if (allowDemoMode) {
        console.warn(
          "[AuthContext] Modo demo activado (Registro por email simulado).",
        );
        const demoUser = {
          uid: `demo-local-${Date.now()}`,
          isAnonymous: false,
          displayName: name || email.split("@")[0],
          email: email,
          getIdToken: async () => "",
        };
        setUser(demoUser as unknown as User);
        return;
      }
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: name });
        // Confirma que el correo existe. DashboardShell bloquea el acceso hasta
        // que emailVerified sea true (cuentas password; Google ya viene
        // verificado por su proveedor).
        await pedirCorreoVerificacion(cred.user).catch((e) =>
          console.warn(
            "[AuthContext] No se pudo enviar el correo de verificación:",
            e,
          ),
        );
      }
    } catch (err: unknown) {
      console.warn(
        "[AuthContext] Error en Email Sign-Up:",
        (err as Error)?.message || err,
      );
      const code = (err as { code?: string })?.code ?? "";
      let errMsg = "No se pudo registrar el usuario.";
      if (code === "auth/email-already-in-use")
        errMsg = "El correo ya está en uso.";
      if (code === "auth/weak-password")
        errMsg = "La contraseña es muy débil (mínimo 6 caracteres).";
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const resetPassword = async (email: string) => {
    setError(null);
    try {
      if (!isFirebaseConfigured) {
        throw new Error(
          "Modo local activo: No se puede enviar correo de recuperación.",
        );
      }
      // Llamar a nuestra API personalizada para que Resend envíe el correo Premium
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      // /api/auth/reset-password siempre responde success:true si el correo
      // existe o no (protección anti-enumeración implementada server-side).
      // Solo llega aquí un error real: rate limit, formato inválido o falla
      // de infraestructura — nunca "correo no encontrado".
      type Resp = { error?: string; usarFirebase?: boolean };
      const data = (await res.json().catch(() => ({}))) as Resp;
      if (!res.ok) {
        throw new Error(
          data.error || "No se pudo enviar el correo de recuperación.",
        );
      }
      // Sin remitente propio que entregue a todos, el correo lo manda Firebase.
      if (data.usarFirebase) await restablecerConFirebase(auth, email);
    } catch (err: unknown) {
      console.warn(
        "[AuthContext] Error en Password Reset:",
        (err as Error)?.message || err,
      );
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : "No se pudo enviar el correo de recuperación.";
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const signOut = async (opciones?: { aunConPendientes?: boolean }) => {
    // Sin señal, cerrar sesión borra del equipo lo que aún no sale: se avisa
    // primero. `opciones` puede llegar como evento de clic: solo cuenta `true`.
    if (opciones?.aunConPendientes !== true) {
      try {
        const { revisarPendientes, totalPendientes } = await import("@/lib/pwa/datosDelEquipo");
        const pendientes = await revisarPendientes();
        const n = totalPendientes(pendientes);
        if (pendientes.sinSenal && n > 0) {
          toast.warning(
            n === 1
              ? "Hay 1 cambio que aún no sale de este equipo. Si cierras sesión sin señal, se pierde."
              : `Hay ${n} cambios que aún no salen de este equipo. Si cierras sesión sin señal, se pierden.`,
            {
              duration: 15000,
              action: { label: "Cerrar igual", onClick: () => void signOut({ aunConPendientes: true }) },
            },
          );
          return;
        }
      } catch {
        // Si no se puede revisar, se cierra sesión como siempre.
      }
    }
    try {
      if (auth.currentUser) {
        await clearOfflineQueue();
      }
      clearActiveProject();
      void import("@/lib/pwa/registrarServiceWorker").then((m) => m.limpiarPaginasGuardadas());
      setUser(null);
      setSesion(null);
      document.cookie =
        "guest_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      document.cookie =
        "session_active=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      await setSessionCookie(null, { forzar: true });
      if (isFirebaseConfigured) {
        await firebaseSignOut(auth);
        // Equipo compartido: la copia local de Firestore (todo lo leído) no
        // queda para el siguiente usuario. Firestore queda terminado, así que
        // se recarga la app. Ver lib/pwa/datosDelEquipo.ts.
        const { borrarDatosDelEquipo } = await import("@/lib/pwa/datosDelEquipo");
        const borrado = await borrarDatosDelEquipo();
        if (!borrado) {
          toast.info("Cierra las otras pestañas de ObraPro para borrar los datos guardados en este equipo.");
        }
        // Recargar la misma dirección: el panel lleva al inicio por sí solo y
        // páginas como /unirse conservan su enlace de invitación. Si hubo
        // aviso, se deja leer antes de recargar.
        window.setTimeout(() => window.location.reload(), borrado ? 0 : 3500);
      }
    } catch (err) {
      console.error("[AuthContext] Error al cerrar sesión:", err);
      setUser(null);
      void setSessionCookie(null, { forzar: true });
    }
  };

  const clearError = () => setError(null);

  /**
   * Fuerza la sincronización de la cookie de servidor y devuelve si quedó
   * lista. Lo usan el login/registro (antes de navegar) y el efecto de /login
   * para reparar una sesión de Firebase sin cookie sin caer en un bucle.
   */
  const sincronizarSesionServidor = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    return setSessionCookie(auth.currentUser, { forzar: true });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        sesion,
        fallaLecturaCuenta,
        loading,
        error,
        isAnonymous: user?.isAnonymous ?? false,
        signInWithGoogle,
        signInAsGuest,
        signInWithEmail,
        sincronizarSesionServidor,
        signUpWithEmail,
        resetPassword,
        signOut,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}
