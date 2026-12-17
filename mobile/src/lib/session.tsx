import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import { api, isNotFound, loadDemoUser, setDemoUser } from "./api";
import { pendingJoin } from "./links";
import { disableNotifications } from "./notifications";
import { isSupabaseConfigured, supabase } from "./supabase";

type Session = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; subject: string };

type SessionValue = {
  session: Session;
  signInDemo: (id: string) => Promise<void>;
  signOut: (options?: { keepInvite: boolean }) => Promise<void>;
};

const SessionContext = createContext<SessionValue>({
  session: { status: "loading" },
  signInDemo: async () => {},
  signOut: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session>({ status: "loading" });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      loadDemoUser().then((id) => setSession(id ? { status: "signed-in", subject: id } : { status: "signed-out" }));
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      setSession(id ? { status: "signed-in", subject: id } : { status: "signed-out" });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const id = next?.user.id;
      setSession((current) => {
        if (current.status !== "signed-in" || current.subject !== id) queryClient.clear();
        return id ? { status: "signed-in", subject: id } : { status: "signed-out" };
      });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const signInDemo = useCallback(async (id: string) => {
    await setDemoUser(id);
    queryClient.clear();
    setSession({ status: "signed-in", subject: id });
  }, [queryClient]);

  const signOut = useCallback(async (options?: { keepInvite: boolean }) => {
    const invite = pendingJoin.peek();
    if (invite && options?.keepInvite) await pendingJoin.resetSignIn(invite);
    else await pendingJoin.clear(invite);
    await disableNotifications();
    if (isSupabaseConfigured) await supabase.auth.signOut({ scope: "local" });
    else await setDemoUser(null);
    queryClient.clear();
    setSession({ status: "signed-out" });
  }, [queryClient]);

  return <SessionContext.Provider value={{ session, signInDemo, signOut }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

export function usePendingJoin() {
  return useSyncExternalStore(pendingJoin.subscribe, pendingJoin.peek, pendingJoin.peek);
}

/** The signed-in person's profile; null means they still need to set one up. */
export function useMe() {
  const { session } = useSession();
  return useQuery({
    queryKey: ["me", session.status === "signed-in" ? session.subject : null],
    enabled: session.status === "signed-in",
    queryFn: async () => {
      try {
        return await api.me();
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
  });
}

/**
 * Query keys scoped to the signed-in person. A request that finishes after an
 * account switch writes under the old person's keys, never into the new one's view.
 */
export function useKeys() {
  const { session } = useSession();
  const subject = session.status === "signed-in" ? session.subject : "signed-out";
  return useMemo(() => ({
    plans: ["plans", subject] as const,
    places: ["places", subject] as const,
    crews: ["crews", subject] as const,
    stats: ["stats", subject] as const,
    plan: (id: string) => ["plan", subject, id] as const,
  }), [subject]);
}
