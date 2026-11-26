"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, type Message, type Room } from "@/lib/supabase";
import { useAuth } from "@/lib/useAuth";

export function RoomClient() {
  const { id: roomId } = useParams<{ id: string }>();
  const { state } = useAuth();
  const myId = state.status === "signed-in" ? state.user.id : null;

  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const namesRef = useRef(names);
  useEffect(() => {
    namesRef.current = names;
  }, [names]);

  // 닉네임 목록 불러오기 (새 멤버가 들어오면 다시 호출)
  const loadNames = useCallback(async () => {
    const { data: members } = await supabase
      .from("room_members")
      .select("user_id")
      .eq("room_id", roomId);
    const ids = (members ?? []).map((m) => m.user_id);
    if (ids.length === 0) return;
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, nickname")
      .in("id", ids);
    setNames(Object.fromEntries((profiles ?? []).map((p) => [p.id, p.nickname])));
  }, [roomId]);

  const markRead = useCallback(async () => {
    if (!myId) return;
    await supabase
      .from("room_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("room_id", roomId)
      .eq("user_id", myId);
  }, [roomId, myId]);

  // 방 정보 + 최근 메시지 + 실시간 구독
  useEffect(() => {
    if (!myId) return;
    let cancelled = false;

    (async () => {
      const { data: roomData, error: roomError } = await supabase
        .from("rooms")
        .select("id, name, invite_code, created_at")
        .eq("id", roomId)
        .maybeSingle();
      if (cancelled) return;
      if (roomError || !roomData) {
        setError("방을 찾을 수 없거나 멤버가 아니에요.");
        return;
      }
      setRoom(roomData);

      const { data: recent } = await supabase
        .from("messages")
        .select("*")
        .eq("room_id", roomId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (cancelled) return;
      setMessages((recent ?? []).reverse());
      loadNames();
      markRead();
    })();

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          // 처음 보는 사람이 말하면 닉네임 목록 다시 불러오기
          if (msg.user_id && !namesRef.current[msg.user_id]) loadNames();
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      markRead();
    };
  }, [roomId, myId, loadNames, markRead]);

  // 새 메시지가 오면 맨 아래로 스크롤
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content || !myId) return;
    setText("");
    const { data, error } = await supabase
      .from("messages")
      .insert({ room_id: roomId, user_id: myId, content })
      .select()
      .single();
    if (error) {
      setError(error.message);
      setText(content);
      return;
    }
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
  }

  async function copyInvite() {
    if (!room) return;
    await navigator.clipboard.writeText(`${location.origin}/join/${room.invite_code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (state.status === "loading") return <Center>불러오는 중...</Center>;
  if (state.status === "signed-out")
    return (
      <Center>
        <Link href="/" className="underline">
          먼저 닉네임을 정해주세요
        </Link>
      </Center>
    );

  return (
    <main className="mx-auto flex h-dvh w-full max-w-xl flex-col">
      <header className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <Link href="/" className="text-zinc-500">
          ←
        </Link>
        <h1 className="flex-1 truncate font-semibold">{room?.name ?? "..."}</h1>
        <span className="text-xs text-zinc-500">{Object.keys(names).length}명</span>
        <button
          onClick={copyInvite}
          className="rounded-full border border-zinc-300 px-3 py-1 text-xs dark:border-zinc-700"
        >
          {copied ? "복사됨!" : "초대 링크"}
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-4">
        {error && <p className="text-center text-sm text-red-500">{error}</p>}
        {messages.map((m, i) => {
          const mine = m.user_id === myId;
          const showName = !mine && messages[i - 1]?.user_id !== m.user_id;
          const name = m.kind === "bot" ? "🤖 봇" : (m.user_id && names[m.user_id]) || "알 수 없음";
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {showName && <span className="mb-1 text-xs text-zinc-500">{name}</span>}
              <div className="flex items-end gap-1">
                {mine && <Time at={m.created_at} />}
                <p
                  className={`max-w-[75vw] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 sm:max-w-sm ${
                    m.kind === "bot"
                      ? "bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100"
                      : mine
                        ? "bg-amber-300 text-zinc-900"
                        : "bg-zinc-100 dark:bg-zinc-800"
                  }`}
                >
                  {m.content}
                </p>
                {!mine && <Time at={m.created_at} />}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={send}
        className="flex gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800"
      >
        <input
          className="flex-1 rounded-full border border-zinc-300 bg-transparent px-4 py-2 outline-none focus:border-amber-500 dark:border-zinc-700"
          placeholder="메시지 입력 (곧 @봇 호출 가능)"
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="rounded-full bg-amber-400 px-4 py-2 font-medium text-zinc-900 disabled:opacity-50"
          disabled={!text.trim()}
        >
          전송
        </button>
      </form>
    </main>
  );
}

function Time({ at }: { at: string }) {
  return (
    <span className="shrink-0 text-[10px] text-zinc-400">
      {new Date(at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}
    </span>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <main className="flex flex-1 items-center justify-center text-zinc-500">{children}</main>;
}
