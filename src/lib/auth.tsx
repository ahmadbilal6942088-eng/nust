import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { user: User | null; session: Session | null; isAdmin: boolean; loading: boolean; refreshRole: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, session: null, isAdmin: false, loading: true, refreshRole: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleUserId, setRoleUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRole = async (uid: string | undefined) => {
    if (!uid) { setRoleUserId(null); setIsAdmin(false); return; }
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").maybeSingle();
    setIsAdmin(!!data);
    setRoleUserId(uid);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (_e === "SIGNED_OUT") { setIsAdmin(false); setRoleUserId(null); }
      setTimeout(() => {
        void loadRole(s?.user.id);
        if (s?.user) {
          const meta = (s.user.user_metadata?.["full_name"] as string)?.trim();
          if (meta) {
            void supabase.from("profiles").upsert({ id: s.user.id, full_name: meta }, { onConflict: "id" });
          } else {
            void supabase.from("profiles").upsert({ id: s.user.id, full_name: s.user.email?.split("@")[0] || "Student" }, { onConflict: "id", ignoreDuplicates: true });
          }
        }
      }, 0);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      void loadRole(data.session?.user.id).finally(() => setLoading(false));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, session, isAdmin: isAdmin && roleUserId === session?.user.id, loading, refreshRole: () => loadRole(session?.user.id) }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
