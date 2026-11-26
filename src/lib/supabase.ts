import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    ".env.local 에 NEXT_PUBLIC_SUPABASE_URL 과 NEXT_PUBLIC_SUPABASE_ANON_KEY 를 설정하세요.",
  );
}

// 브라우저 전용 클라이언트. 로그인 세션은 localStorage 에 저장됩니다.
export const supabase = createClient(url, key);

export type Room = {
  id: string;
  name: string;
  invite_code: string;
  created_at: string;
};

export type Message = {
  id: number;
  room_id: string;
  user_id: string | null;
  kind: "user" | "bot";
  content: string;
  created_at: string;
};
