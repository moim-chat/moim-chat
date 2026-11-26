"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NicknameForm } from "@/components/NicknameForm";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/useAuth";

// 초대 링크: /join/abcd1234
export function JoinClient() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { state, signInWithNickname } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const ready = state.status === "signed-in" && !!state.nickname;

  useEffect(() => {
    if (!ready) return;
    supabase.rpc("join_room", { p_code: code }).then(({ data, error }) => {
      if (error) setError("초대 링크가 올바르지 않아요.");
      else router.replace(`/rooms/${data}`);
    });
  }, [ready, code, router]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-16">
      <h1 className="text-2xl font-bold">🍻 모임챗 초대</h1>
      {state.status === "loading" && <p className="text-zinc-500">불러오는 중...</p>}
      {!ready && state.status !== "loading" && (
        <NicknameForm title="채팅방에서 쓸 닉네임" onSubmit={signInWithNickname} />
      )}
      {ready && !error && <p className="text-zinc-500">채팅방에 들어가는 중...</p>}
      {error && <p className="text-red-500">{error}</p>}
    </main>
  );
}
