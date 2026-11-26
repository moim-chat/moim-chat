"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

type AuthState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: User; nickname: string | null };

// 닉네임만으로 시작하는 익명 로그인 훅
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const load = useCallback(async (user: User | null) => {
    if (!user) {
      setState({ status: "signed-out" });
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("nickname")
      .eq("id", user.id)
      .maybeSingle();
    setState({ status: "signed-in", user, nickname: data?.nickname ?? null });
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const signInWithNickname = useCallback(
    async (nickname: string) => {
      let user = (await supabase.auth.getUser()).data.user;
      if (!user) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
        user = data.user;
      }
      if (!user) throw new Error("로그인에 실패했어요.");
      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, nickname: nickname.trim() });
      if (error) throw error;
      await load(user);
    },
    [load],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return { state, signInWithNickname, signOut };
}
