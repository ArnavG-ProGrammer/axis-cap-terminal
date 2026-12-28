"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User } from '@supabase/supabase-js';

// This only decides whether the admin link shows. The database rules in
// supabase_setup.sql decide who can read what. Never use user_metadata here:
// users can edit their own.
const isAdminEmail = (email?: string) =>
  !!email && !!process.env.NEXT_PUBLIC_ADMIN_EMAIL && email.toLowerCase() === process.env.NEXT_PUBLIC_ADMIN_EMAIL.toLowerCase();

// Define the shape of our auth context
interface AuthContextType {
  session: Session | null;
  user: User | null;
  isAuthenticated: boolean | null;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isAuthenticated: null,
  isAdmin: false,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const initializeAuth = async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error("Auth Session Error:", error);
      }

      setSession(session);
      setUser(session?.user ?? null);
      setIsAuthenticated(!!session);
      
      setIsAdmin(isAdminEmail(session?.user?.email));
    };

    initializeAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setIsAuthenticated(!!session);
        
        setIsAdmin(isAdminEmail(session?.user?.email));
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, user, isAuthenticated, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}
