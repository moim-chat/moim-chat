"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NicknameForm } from "@/components/NicknameForm";
import { supabase, type Room } from "@/lib/supabase";
import { useAuth } from "@/lib/useAuth";

export default function Home() {
  const { state, signInWithNickname, signOut } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">🍻 모임챗</h1>
        {state.status === "signed-in" && state.nickname && (
          <div className="flex items-center gap-3 text-sm">
            <span>{state.nickname}</span>
            <button className="text-zinc-500 underline" onClick={signOut}>
              나가기
            </button>
          </div>
        )}
      </header>

      {state.status === "loading" && <p className="text-zinc-500">불러오는 중...</p>}

      {(state.status === "signed-out" ||
        (state.status === "signed-in" && !state.nickname)) && (
        <div className="flex flex-col items-center gap-4 pt-10">
          <p className="text-center text-zinc-500">
            친구들과 수다 떨다가 <b>@봇</b>을 부르면
            <br />
            일정, 정산, 요약을 대신 해줘요.
          </p>
          <NicknameForm onSubmit={signInWithNickname} />
        </div>
      )}

      {state.status === "signed-in" && state.nickname && <RoomList />}
    </main>
  );
}

function RoomList() {
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("rooms")
      .select("id, name, invite_code, created_at")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setRooms(data ?? []);
      });
  }, []);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const { data, error } = await supabase.rpc("create_room", { p_name: name.trim() });
    if (error) return setError(error.message);
    router.push(`/rooms/${data}`);
  }

  return (
    <section className="flex flex-col gap-6">
      <form onSubmit={createRoom} className="flex gap-2">
        <input
          className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-amber-500 dark:border-zinc-700"
          placeholder="새 방 이름 (예: 제주도 여행팟)"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="rounded-lg bg-amber-400 px-4 py-2 font-medium text-zinc-900">
          만들기
        </button>
      </form>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-zinc-500">내 채팅방</h2>
        {rooms === null && <p className="text-zinc-500">불러오는 중...</p>}
        {rooms?.length === 0 && (
          <p className="text-zinc-500">
            아직 방이 없어요. 방을 만들거나 친구에게 초대 링크를 받아보세요.
          </p>
        )}
        {rooms?.map((room) => (
          <Link
            key={room.id}
            href={`/rooms/${room.id}`}
            className="rounded-xl border border-zinc-200 px-4 py-3 hover:border-amber-400 dark:border-zinc-800"
          >
            {room.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
