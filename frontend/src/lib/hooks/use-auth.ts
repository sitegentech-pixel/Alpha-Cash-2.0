"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        // Obter usuário atual
        const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser();
        
        if (userError) {
          if (userError.message.includes("refresh_token_not_found") || userError.message.includes("Invalid Refresh Token")) {
            console.error("[useAuth] Sessão inválida, deslogando...");
            await supabase.auth.signOut();
            router.push("/login");
            return;
          }
          throw userError;
        }

        if (mounted) {
          setUser(currentUser);
          
          // Obter sessão para o token
          const { data: { session } } = await supabase.auth.getSession();
          setToken(session?.access_token || null);
        }

        if (!currentUser) {
          router.push("/login");
        }
      } catch (error) {
        console.error("[useAuth] Erro na inicialização:", error);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!mounted) return;

        setUser(session?.user ?? null);
        setToken(session?.access_token ?? null);

        if (!session?.user) {
          router.push("/login");
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return { user, token, loading };
}
