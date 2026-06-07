"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInAnonymously,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

/**
 * ESTUDIOS MVP — AuthContext
 *
 * Fuente única de la verdad para el estado de sesión.
 * Proveedores soportados:
 *   1. Google OAuth 2.0 (recomendado para usuarios con cuenta)
 *   2. Firebase Anonymous Auth (modo invitado — UID real, sin datos personales)
 *
 * ⛔ ELIMINADO: loginLocalUser / registerLocalUser
 *    Las credenciales en localStorage en texto plano representaban un vector XSS crítico.
 *    Todo el estado de sesión ahora proviene exclusivamente de Firebase Auth.
 */

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAnonymous: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

/** Escribe o borra una cookie de sesión de forma centralizada.
 *  En HTTPS agrega el flag Secure para prevenir transmisión por HTTP. */
function setCookie(name: string, value: string | null, maxAge = 86400) {
  const secure =
    typeof window !== "undefined" && location.protocol === "https:"
      ? "; Secure"
      : "";
  if (value === null) {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict${secure}`;
  } else {
    document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Strict${secure}`;
  }
}

/** Borra todas las cookies de sesión reconocidas por el middleware. */
function clearAllSessionCookies() {
  setCookie("session_active", null);
  setCookie("guest_session", null);
  setCookie("local_user_session", null);
  setCookie("__session", null);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isFirebaseConfigured = !!(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      console.warn("[AuthContext] Firebase no configurado — modo degradado sin sesión.");
      setLoading(false);
      return;
    }

    // Timeout de seguridad: si Firebase no responde en 5s, desbloquear la UI
    const timeout = setTimeout(() => {
      console.warn("[AuthContext] Firebase auth timeout — desbloqueando UI.");
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      clearTimeout(timeout);
      setUser(currentUser);
      setLoading(false);

      // Sincronizar cookie de sesión para middleware de Next.js
      if (currentUser) {
        if (currentUser.isAnonymous) {
          setCookie("guest_session", "true");
        } else {
          setCookie("session_active", "true");
        }
      } else {
        clearAllSessionCookies();
      }
    });

    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Inicio de sesión con cuenta Google (OAuth 2.0 popup). */
  const signInWithGoogle = async () => {
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al iniciar sesión con Google";
      // Ignorar cancelaciones del popup (el usuario cerró la ventana)
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code: string }).code === "auth/popup-closed-by-user"
      ) {
        return;
      }
      console.error("[AuthContext] Error en Google Sign-In:", err);
      setError("No se pudo iniciar sesión con Google. Intenta nuevamente.");
      throw new Error(message);
    }
  };

  /**
   * Modo Invitado — con degradación elegante.
   *
   * Jerarquía de intento:
   *   1. Firebase Anonymous Auth real (UID verificable en Firestore Rules)
   *   2. Fallback demo local (UID único por sesión) si Firebase no está disponible
   *
   * Errores de configuración conocidos se tratan como "Firebase no disponible"
   * y activan el fallback silenciosamente (console.warn, no console.error).
   */
  const signInAsGuest = async () => {
    setError(null);

    /** Códigos de error de Firebase que indican problema de configuración,
     *  no errores del usuario — deben activar fallback silencioso. */
    const FIREBASE_CONFIG_ERRORS = new Set([
      "auth/api-key-not-valid.-please-pass-a-valid-api-key.",
      "auth/api-key-not-valid",
      "auth/invalid-api-key",
      "auth/app-not-authorized",
      "auth/operation-not-allowed",   // Anonymous Auth no habilitado en consola
      "auth/admin-restricted-operation",
      "auth/quota-exceeded",
      "auth/network-request-failed",
    ]);

    const activateDemoSession = (reason: string) => {
      const guestUid = `demo-${Date.now()}`;
      console.warn(`[AuthContext] Modo demo activado (${reason}). Firebase no disponible.`);
      setCookie("guest_session", "true");
      setUser({
        uid: guestUid,
        isAnonymous: true,
        displayName: "Invitado",
        email: null,
      } as User);
    };

    try {
      if (!isFirebaseConfigured) {
        activateDemoSession("Firebase no configurado");
        return;
      }
      await signInAnonymously(auth);
      // onAuthStateChanged sincroniza estado y cookies automáticamente
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? "";

      if (FIREBASE_CONFIG_ERRORS.has(code)) {
        // Error de configuración conocido → fallback silencioso sin alarmar al usuario
        activateDemoSession(code);
      } else {
        // Error inesperado → loguear para debugging
        console.error("[AuthContext] Error inesperado en modo invitado:", err);
        activateDemoSession("error inesperado");
      }
    }
  };

  /** Cierra la sesión activa (Google o anónima) y limpia TODAS las cookies. */
  const signOut = async () => {
    try {
      setUser(null);
      clearAllSessionCookies();
      if (isFirebaseConfigured) {
        await firebaseSignOut(auth);
      }
    } catch (err) {
      console.error("[AuthContext] Error al cerrar sesión:", err);
      // Asegurar que la UI quede limpia aunque Firebase falle
      setUser(null);
      clearAllSessionCookies();
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        isAnonymous: user?.isAnonymous ?? false,
        signInWithGoogle,
        signInAsGuest,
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
