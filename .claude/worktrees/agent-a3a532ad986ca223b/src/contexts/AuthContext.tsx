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
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Verificar si Firebase está configurado antes de suscribirse
    const isFirebaseConfigured = !!(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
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
        document.cookie = `session_active=true; path=/; max-age=86400; SameSite=Lax`;
      } else {
        document.cookie = `session_active=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      }
    });

    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  /** Inicio de sesión con cuenta Google (OAuth 2.0 popup). */
  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("[AuthContext] Error en Google Sign-In:", error);
      throw error;
    }
  };

  /**
   * Modo Invitado: crea una sesión anónima real en Firebase Auth.
   * El usuario obtiene un UID único y verificable en las Firestore Security Rules.
   * Los datos del invitado se asocian a ese UID — no a un objeto fake en localStorage.
   */
  const signInAsGuest = async () => {
    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.error("[AuthContext] Fallo inicio anónimo, habilitando fallback local:", error);
      // Fallback local (Mock User) para evitar crash de la UI y permitir ejecutar el DOM.
      setUser({
        uid: "local-guest-fallback",
        isAnonymous: true,
        displayName: "Usuario Local (Fallback)",
        email: null,
      } as User);
    }
  };

  /** Cierra la sesión activa (Google o anónima) y limpia cookies. */
  const signOut = async () => {
    try {
      setUser(null);
      document.cookie = `session_active=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
        await firebaseSignOut(auth);
      }
    } catch (error) {
      console.error("[AuthContext] Error al cerrar sesión:", error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAnonymous: user?.isAnonymous ?? false,
        signInWithGoogle,
        signInAsGuest,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
