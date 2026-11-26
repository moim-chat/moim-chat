# 06. 협업 규칙

> 상태: 초안 · 처음엔 가볍게 시작하고 불편하면 바꾸기

## Git 브랜치 전략 (GitHub Flow)

```
main  ─────●─────────●─────────●───── 항상 동작하는 상태, Vercel 자동 배포
            \       /  \       /
feat/bot-summary ●─●    fix/scroll ●
```

- `main`에 직접 push 금지 → 반드시 **PR(Pull Request)**로 합치기
- 브랜치 이름: `종류/짧은-설명`
  - `feat/settlement-card`, `fix/chat-scroll`, `docs/tech-design`, `refactor/bot-router`
- 하나의 브랜치는 **하나의 작업**만, 2~3일 안에 합칠 수 있는 크기로

## 커밋 메시지

```
종류: 무엇을 했는지 (한국어 OK)

feat: 정산 결과 카드 추가
fix: 새 메시지 올 때 스크롤 안 내려가는 문제 수정
docs: 기술 설계서에 ERD 추가
refactor: 봇 의도 분류 함수 분리
test: 정산 알고리즘 나머지 케이스 테스트
chore: 패키지 업데이트
```

## PR 규칙

- PR 설명에 **무엇을 / 왜 / 어떻게 확인했는지** + 화면 변경이면 스크린샷
- 관련 이슈 연결: `Closes #12`
- **상대방이 리뷰하고 승인하면** 작성자가 Squash merge
- 리뷰는 24시간 안에, 급하면 메신저로 요청
- 리뷰 코멘트는 친절하게: "이거 왜 이렇게 했어?"보다 "여기 ○○ 하면 어떨까?"

## 이슈 관리

- 할 일은 전부 **GitHub Issues**로 등록하고 **GitHub Projects 보드**(할 일 / 진행 중 / 리뷰 / 완료)로 관리
- 라벨: `feat` `bug` `docs` `design` `ai` · 우선순위 `P0` `P1` `P2`
- 기능 명세서의 기능 ID(F-08 등)를 이슈 제목에 붙이기: `[F-08] 지출 자연어 파싱`

## 코드 스타일

- ESLint 통과 필수 (`npm run lint`)
- 컴포넌트는 `PascalCase.tsx`, 함수·변수는 `camelCase`
- 주석과 UI 문구는 한국어, 변수명은 영어
- 정산 같은 핵심 로직은 **순수 함수 + 테스트**로 작성

## 비밀 정보 (API 키) 관리

- `.env.local`은 **절대 커밋하지 않기** (`.gitignore`에 등록되어 있음)
- 키 이름 목록은 `.env.local.example`에 정리
- Supabase: 한 명이 프로젝트를 만들고 상대를 **Organization 멤버로 초대** → 각자 대시보드에서 키 확인
- OpenAI: 🤝 각자 키 사용 / 공용 키 1개 (공용이면 월 사용 한도 설정)
- 키를 메신저로 보냈다면 확인 후 메시지 삭제

## DB 변경 규칙

- `schema.sql`을 직접 고치지 말고 `supabase/migrations/날짜_설명.sql`로 변경분 추가
- DB를 바꾸는 PR은 상대에게 **"마이그레이션 실행 필요"**라고 알리기

## 소통

- 막히면 **30분 고민 후 바로 질문** (혼자 하루 붙잡지 않기)
- 결정이 필요한 건 회의 때 정하고 [decisions/](decisions/)에 기록
