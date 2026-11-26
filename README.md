# 🍻 모임챗

친구들과 수다 떨다가 `@봇`을 부르면 **일정 잡기, 정산, 대화 요약**을 대신 해주는 모임 전용 채팅 웹앱.

## 개발 로드맵

- [x] **1단계** 닉네임 로그인, 방 만들기, 초대 링크, 실시간 채팅
- [ ] **2단계** `@봇` 호출 + 안 읽은 대화 요약 (OpenAI API)
- [ ] **3단계** 정산: 문장 → 지출 기록 (AI) → 최소 송금 계산 (코드)
- [ ] **4단계** 일정 투표
- [ ] **5단계** 배포 (Vercel), 데모 계정, 시연 영상

## 기획 문서

팀 기획 문서는 [docs/](docs/README.md) 폴더에 있어요.

## 기술 스택

| 영역 | 기술 |
|---|---|
| 프론트 + 서버 | Next.js (App Router), React, Tailwind CSS |
| 로그인 / DB / 실시간 | Supabase (익명 로그인, Postgres, Realtime, RLS) |
| AI | OpenAI API (2단계부터) |

## 로컬 실행 방법

### 1. Supabase 프로젝트 만들기
1. [supabase.com](https://supabase.com)에서 가입하고 **New project**를 만듭니다. (무료)
2. **SQL Editor**에 [`supabase/schema.sql`](supabase/schema.sql) 내용을 전부 붙여넣고 **Run**.
3. **Authentication → Sign In / Providers**에서 **Allow anonymous sign-ins**를 켭니다.
   (닉네임만으로 가입 없이 시작하기 위해 필요)

### 2. 환경 변수
`.env.local.example`을 `.env.local`로 복사하고, Supabase **Project Settings → API**의 URL과 anon(publishable) key를 넣습니다.

```bash
cp .env.local.example .env.local
```

### 3. 실행
```bash
npm install
npm run dev
```
http://localhost:3000 접속 → 닉네임 입력 → 방 만들기 → **초대 링크**를 다른 브라우저(시크릿 창)에서 열면 두 사람이 실시간으로 대화할 수 있어요.

## 구조

```
supabase/schema.sql          DB 테이블, 보안 정책(RLS), 방 생성/입장 함수
src/lib/supabase.ts          Supabase 클라이언트, 타입
src/lib/useAuth.ts           닉네임 기반 익명 로그인 훅
src/app/page.tsx             홈: 닉네임 입력, 내 방 목록, 방 만들기
src/app/join/[code]/         초대 링크로 입장
src/app/rooms/[id]/          실시간 채팅방
```

### 설계 포인트
- **RLS(행 단위 보안)**: 내가 멤버인 방의 메시지만 읽고 쓸 수 있게 DB 레벨에서 막습니다.
- **방 생성/입장은 DB 함수(RPC)**로 처리해서 "방 만들기 + 멤버 추가"가 한 번에 일어나게 했습니다.
- `room_members.last_read_at`은 2단계 "안 읽은 대화 요약"에서 사용합니다.
- `messages.kind = 'bot'`은 AI 봇 메시지용이며, 일반 사용자는 이 값으로 쓸 수 없게 막혀 있습니다.
