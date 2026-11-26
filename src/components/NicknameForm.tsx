"use client";

import { useState } from "react";

export function NicknameForm({
  onSubmit,
  title = "닉네임을 정해주세요",
}: {
  onSubmit: (nickname: string) => Promise<void>;
  title?: string;
}) {
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="flex w-full max-w-sm flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!nickname.trim()) return;
        setBusy(true);
        setError(null);
        try {
          await onSubmit(nickname);
        } catch (err) {
          setError(err instanceof Error ? err.message : "문제가 생겼어요.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <input
        className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-amber-500 dark:border-zinc-700"
        placeholder="예: 민수"
        maxLength={20}
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        autoFocus
      />
      <button
        className="rounded-lg bg-amber-400 px-3 py-2 font-medium text-zinc-900 disabled:opacity-50"
        disabled={busy || !nickname.trim()}
      >
        {busy ? "잠시만요..." : "시작하기"}
      </button>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </form>
  );
}
