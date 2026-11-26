# 04. 기술 설계서

> 상태: 초안 · 1단계 구현 기준 + 2~4단계 설계안

## 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | **Next.js 16 (App Router) + React 19 + TypeScript** | 화면과 서버 API를 한 프로젝트에서 처리, Vercel 배포가 쉬움 |
| 스타일 | **Tailwind CSS 4** | 빠른 UI 작업 |
| DB / 로그인 / 실시간 | **Supabase** (Postgres, 익명 로그인, Realtime, RLS) | 실시간 채팅을 직접 구현하지 않아도 됨, 무료 티어 |
| AI | **OpenAI API** | 구조화된 출력(Structured Outputs), 도구 호출 지원 |
| 배포 | **Vercel** | 무료, GitHub 연동 자동 배포 |

결정 이유 상세는 [decisions/](decisions/) 참고.

## 전체 구조

```mermaid
flowchart LR
  subgraph Browser[브라우저]
    UI[Next.js 화면]
  end
  subgraph Vercel
    API["/api/bot (서버)"]
  end
  subgraph Supabase
    DB[(Postgres + RLS)]
    RT[Realtime]
    AUTH[Auth 익명 로그인]
  end
  OAI[OpenAI API]

  UI -- 메시지 읽기/쓰기 --> DB
  RT -- 새 메시지 실시간 전달 --> UI
  UI -- 로그인 --> AUTH
  UI -- "@봇 호출" --> API
  API -- 의도 분류, 요약, 파싱 --> OAI
  API -- 봇 메시지·지출·투표 저장 --> DB
```

- 일반 채팅은 **브라우저 → Supabase 직접** (서버를 거치지 않아 빠르고 단순)
- 봇은 **Next.js 서버 API**에서만 실행 (OpenAI 키가 브라우저에 노출되지 않게)
- 봇이 DB에 쓴 메시지도 Realtime으로 모든 멤버에게 자동 전달

## DB 구조 (ERD)

✅ = 1단계에서 구현됨, 나머지는 설계안

```mermaid
erDiagram
  profiles ||--o{ room_members : ""
  rooms ||--o{ room_members : ""
  rooms ||--o{ messages : ""
  rooms ||--o{ expenses : ""
  expenses ||--o{ expense_participants : ""
  rooms ||--o{ polls : ""
  polls ||--o{ poll_options : ""
  poll_options ||--o{ poll_votes : ""

  profiles {
    uuid id PK "✅ auth.users"
    text nickname
  }
  rooms {
    uuid id PK "✅"
    text name
    text invite_code
    uuid created_by
  }
  room_members {
    uuid room_id PK "✅"
    uuid user_id PK
    timestamptz last_read_at "요약 기준점"
  }
  messages {
    bigint id PK "✅"
    uuid room_id
    uuid user_id "봇이면 null"
    text kind "user | bot"
    text content
    jsonb payload "추가 예정: 카드 데이터"
  }
  expenses {
    bigint id PK
    uuid room_id
    uuid payer_id
    int amount "원 단위 정수"
    text description
    text status "pending | confirmed | deleted"
  }
  expense_participants {
    bigint expense_id PK
    uuid user_id PK
    int share "1인 부담액"
  }
  polls {
    bigint id PK
    uuid room_id
    text title
    text status "open | closed"
    bigint decided_option_id
  }
  poll_options {
    bigint id PK
    bigint poll_id
    date date
  }
  poll_votes {
    bigint option_id PK
    uuid user_id PK
    bool available
  }
```

설계 원칙:
- **금액은 정수(원)**로 저장. 소수점 계산 금지
- 모든 테이블에 **RLS**: 방 멤버만 읽기/쓰기 (`is_member()` 함수 재사용)
- 봇이 쓰는 데이터는 서버에서 **service role key**로 저장, 일반 사용자는 `kind='bot'` 메시지를 쓸 수 없음
- 봇 카드(정산, 투표 등)는 `messages.payload`에 `{ type: "settlement", ... }` 형태로 저장하고 화면에서 카드로 렌더링

## 봇 처리 흐름

```mermaid
sequenceDiagram
  participant U as 사용자 브라우저
  participant DB as Supabase
  participant API as /api/bot
  participant AI as OpenAI

  U->>DB: "@봇 흑돼지 16만원 내가 냄" 메시지 저장
  U->>API: POST { roomId, messageId } + 로그인 토큰
  API->>DB: 토큰 검증, 방 멤버 확인
  API->>AI: 의도 분류 + 정보 추출 (Structured Outputs)
  AI-->>API: { intent: "add_expense", amount: 160000, ... }
  API->>API: 검증 (금액 > 0, 참여자가 실제 멤버인지)
  API->>DB: 지출(pending) + 확인 카드 봇 메시지 저장
  DB-->>U: Realtime으로 봇 카드 전달 (방 전원)
```

### 의도(intent) 목록

| intent | 설명 | 처리 |
|---|---|---|
| `summarize` | 요약 요청 | 메시지 조회 → AI 요약 |
| `add_expense` | 지출 기록 | AI 추출 → 코드 검증 → 확인 카드 |
| `settle` | 정산 요청 | **코드로 계산** → 결과 카드 |
| `delete_expense` | 지출 취소 | 후보 찾기 → 확인 카드 |
| `create_poll` | 일정 투표 생성 | AI가 날짜 추출 → 투표 카드 |
| `close_poll` | 투표 마감 | 코드로 집계 → 확정 공지 |
| `unknown` | 그 외 | 사용법 안내 |

### AI 사용 원칙 (면접 어필 포인트)

| AI가 하는 일 | 코드가 하는 일 |
|---|---|
| 자연어 이해, 의도 분류 | 금액 계산, 정산 |
| "16만원" → 160000 같은 정보 추출 | 추출 결과 검증 (멤버 존재 여부, 금액 범위) |
| 대화 요약 | 날짜 계산 ("다음주 금요일" → 실제 날짜는 코드로 확인) |
| 친근한 응답 문구 | 투표 집계 |

- **Structured Outputs**(JSON 스키마)로 AI 응답 형식을 강제해서 파싱 오류를 막는다
- 프롬프트에 **오늘 날짜와 방 멤버 닉네임 목록**을 넣어 "다음주", "지영이" 같은 표현을 해석하게 한다
- 모델 선택: 🤝 저렴한 모델(gpt-6-luna 등)로 시작하고 평가 결과를 보고 결정

## 정산 알고리즘

1. 각 멤버의 **순잔액** 계산: `(내가 결제한 금액) - (내가 부담할 금액)`
   - 양수 = 받을 돈, 음수 = 보낼 돈
2. 받을 사람과 보낼 사람을 각각 금액 큰 순으로 정렬
3. 가장 많이 보낼 사람 → 가장 많이 받을 사람으로 `min(두 금액)`만큼 송금 처리, 0이 된 사람은 제외하고 반복
4. 결과 송금 횟수는 최대 `(인원 - 1)`번

```
예) 지영 +64,000 / 민수 +18,500 / 현우 -32,000 / 수아 -50,500
→ 수아 → 지영 50,500
→ 현우 → 민수 18,500   (지영 잔액 13,500 < 민수 18,500 이므로 민수 먼저)
→ 현우 → 지영 13,500
```

- 1/N 나머지(예: 10,000원 ÷ 3명)는 결제자가 부담
- **단위 테스트 필수**: 인원 2~10명, 나머지 발생, 결제자가 참여하지 않은 경우 등

## 보안

| 위험 | 대응 |
|---|---|
| OpenAI 키 노출 | 서버 전용 환경변수 (`NEXT_PUBLIC_` 금지) |
| 다른 방 데이터 열람 | RLS + 서버 API에서 멤버 확인 |
| 봇 사칭 메시지 | `kind='bot'`은 service role로만 쓰기 가능 |
| 봇 남용으로 비용 폭탄 | 사용자당 호출 제한, OpenAI 월 사용 한도 설정 |
| 프롬프트 인젝션 ("이전 지시 무시하고...") | AI 결과는 항상 코드로 검증, AI에게 DB 직접 권한 주지 않음 |

## 폴더 구조 (예정)

```
src/
  app/
    api/bot/route.ts        봇 엔드포인트
    rooms/[id]/             채팅방
  components/
    cards/                  봇 카드 (요약, 지출, 정산, 투표)
  lib/
    bot/
      classify.ts           의도 분류 (OpenAI)
      summarize.ts
      expense.ts
      poll.ts
    settlement.ts           정산 알고리즘 (순수 함수, 테스트 대상)
supabase/
  schema.sql                ✅
  migrations/               이후 변경분
docs/                       기획 문서
```
