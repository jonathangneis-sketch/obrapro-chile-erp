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

/** Escribe o borra una cookie de sesión de forma centralizada. */
function setCookie(name: string, value: string | null, maxAge = 86400) {
  if (value === null) {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  } else {
    document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax`;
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
   * Modo Invitado: crea una sesión anónima real en Firebase Auth.
   * El usuario obtiene un UID único y verificable en las Firestore Security Rules.
   * Los datos del invitado se asocian a ese UID — no a un objeto fake en localStorage.
   *
   * Fallback: si Firebase Anonymous Auth falla (ej. no habilitado en consola),
   * se crea una sesión local temporal con UID aleatorio para no bloquear la demo.
   */
  const signInAsGuest = async () => {
    setError(null);
    try {
      if (isFirebaseConfigured) {
        await signInAnonymously(auth);
        // onAuthStateChanged actualiza el estado y las cookies automáticamente
      } else {
        // Fallback offline: sesión simulada con UID único
        const guestUid = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        setCookie("guest_session", "true");
        setUser({
          uid: guestUid,
          isAnonymous: true,
          displayName: "Invitado",
          email: null,
        } as User);
      }
    } catch (err: unknown) {
      console.error("[AuthContext] Error en modo invitado:", err);
      // Fallback graceful: crear sesión local si Firebase falla
      const guestUid = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setCookie("guest_session", "true");
      setUser({
        uid: guestUid,
        isAnonymous: true,
        displayName: "Invitado (offline)",
        email: null,
      } as User);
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

export const useAuth = () => useContext(AuthContext);
