"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { 
  User,
  onAuthStateChanged, 
  signInWithPopup, 
  signOut as firebaseSignOut 
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  registerLocalUser: (email: string, pass: string, name: string) => Promise<void>;
  loginLocalUser: (email: string, pass: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if we have a local simulated user first
    const localUserStr = typeof window !== 'undefined' ? localStorage.getItem("local_user_session") : null;
    if (localUserStr) {
      setUser(JSON.parse(localUserStr));
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!localUserStr) {
        setUser(currentUser);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Error signing in with Google:", error);
      throw error;
    }
  };

  const registerLocalUser = async (email: string, pass: string, name: string) => {
    throw new Error("Registro local deshabilitado. Use Google Sign-In.");
  };

  const loginLocalUser = async (email: string, pass: string) => {
    throw new Error("Registro local deshabilitado. Use Google Sign-In.");
  };

  const signOut = async () => {
    try {
      localStorage.removeItem("local_user_session");
      setUser(null);
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const signInAsGuest = async () => {
    const guestUser = { uid: "guest123", email: "guest@inacap.cl", displayName: "Invitado Temporal" };
    localStorage.setItem("local_user_session", JSON.stringify(guestUser));
    // Set cookie so middleware (which reads cookies) can also detect the session
    document.cookie = `local_user_session=${encodeURIComponent(JSON.stringify(guestUser))}; path=/; max-age=86400; SameSite=Lax`;
    setUser(guestUser as unknown as User);
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signInAsGuest, registerLocalUser, loginLocalUser, signOut }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
