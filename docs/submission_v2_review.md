# Veristep V2 스토리 3단계 모의심사 (2026-12-26)

대상: `docs/constructed_story_v2.md` (ConstructEd 2026, 9,798자 / 1,790단어 / 14문단), `docs/devpost_story_v2.md` (Syntax Hacks 2026, 8,480자 / 1,549단어 / 15문단)

자동 검증(스크립트): 두 파일 모두 순수 ASCII(비ASCII 0자), `##`·`-`/`*` 시작 줄 0, em-dash `—`·`–`·`•`·`■`·`·`·`…`·`×`·`÷`·`−`·`→`·백틱·`**`·`\n` 문자열 0, 템플릿 소제목(`Inspiration`, `What it does`, `How it was built`, `The educational problem`, `Thematic track`, `Built with`, `Key Features`) 0.

## 1단계 — 소리 내어 읽기 (AI티·템플릿 잔재 점검)

- 두 글 모두 소제목 없는 1인칭 평문 14~15문단. 도입은 문장으로 시작하고("You finish an algebra problem, turn to the answer key, and the answer is wrong." / "When you solve an equation by hand, each line is supposed to be the same equation as the line above, just written another way."), "In today's world"·"Furthermore"·"Moreover"·균등 3항 나열·과한 이모지·체크리스트 같은 전형적 AI 신호가 없다.
- 구체적 수치와 실패 경험이 글의 뼈대다: 2x - 8 = 0 / 2x - 11 = 0, 1 of 40 sampled points, 13 - 5 is 8, not 9, x = 9/2, the parser first read 2x + 3 as (2x) times (+3), the self-check panel went stale on the "or" line.
- 수정 이력(읽으면서 고친 것):
  1. ConstructEd 첫 문장을 "I have watched people do algebra homework..."에서 독자 경험 "You finish an algebra problem..."으로 바꿔, 겪지 않은 개인 경험을 단정하지 않게 했다.
  2. 예제 4줄을 코드 블록처럼 줄바꿈으로 두지 않고 "2(x + 3) = 14, then 2x + 6 = 14, then 2x = 8, then x = 4" 문장형으로 바꿨다. Devpost 에디터에서 홑줄바꿈이 한 줄로 합쳐질 수 있어서다.
  3. "How it was built", "What was hard", "Limits and what is next" 같은 템플릿 소제목을 지우고 각각 "The engine behind the page is plain JavaScript...", "Two things were harder than I expected.", "Some limits are on purpose." 같은 문단 첫 문장으로 흡수했다.
  4. 오늘 고친 결함(근이 같은 줄의 Self-check 행, Copy report의 "Last sound line" 문구, 좁은 화면 헤더, Clear의 URL 초기화)을 과장 없이 한 문장씩 넣어 V2 앱과 글의 내용을 일치시켰다.
- 남은 표현 검수: "no tolerance, no floating point drift, no server" 같은 3연 나열은 사람이 쓴 기술 글에서도 흔한 리듬이라 유지. 근거 없는 최상급("the best", "revolutionary")이나 AI 미사여구 없음.

## 2단계 — 남의 시점 (심사위원이 처음 보는 화면)

- ConstructEd 심사위원(교육 문제 30%): 글 첫 두 문단이 "답만 보고 지우는 학생"이라는 장면을 바로 세우고, "diagnosis gap, not an effort gap" 한 문장으로 문제를 정의한다. "왜 지금 중요한가"는 교사 1명이 30명의 풀이를 한 줄씩 읽을 수 없다는 현실로 받친다. 해결책은 점수가 아니라 첫 파괴 지점+오개념 이름이며, Understand and Diagnose 트랙(오개념 분류기)에 정면으로 해당한다.
- 차별점 질문("이미 있는 수학 풀이 검사기·AI 튜터와 뭐가 다른가?"): LLM이 풀이를 요약해 주는 것이 아니라, 손으로 쓴 표기를 정확 유리수 다항식으로 읽고 "두 줄이 같은 방정식인가"를 상수배 판정과 근 집합 비교로 결정한다. 여기에 40점 샘플이라는 독립 교차검증을 화면에 같이 보여 준다는 점이 다르다.
- 라이브 확인 동선: 글 안에 라이브 URL·GitHub URL이 있고, 데모 영상은 실제 배포 앱을 클릭·타이핑한 2:00 화면 녹화다(슬라이드·합성 음성 없음). 심사위원이 1분 안에 직접 Distribution slip 칩을 눌러 같은 장면을 재현할 수 있다.
- 약점으로 보일 수 있는 곳과 방어: ① 학생 대상 실증 데이터가 없는 점 → 글에서 "checked against hand-computed mathematics, not yet against students"로 인정하고, 학급 세트 채점 비교라는 다음 평가 계획을 구체적으로 제시. ② 1/x 같은 식의 나눗셈·음수/분수 지수 미지원 → "refused with a message rather than guessed at"로 한계를 명시.
- Syntax Hacks 심사위원(Real problem / The build / Originality / The demo): "누가 왜 쓰는가"가 첫 두 문단과 "It is for students... and for teachers, tutors and parents" 문장에 답이 있고, "how to try it"은 라이브 링크와 예제 칩 안내로 답한다. The build는 정확 유리수 산술·파서·동치 판정·샘플 교차검증 4단락과 72 tests/143 assertions, CI, GitHub Pages로 뒷받침된다. Originality는 상수배 판정 + 근 집합 비교 + 40점 샘플 + 오개념 진단 규칙 순서(부호 → 분배 → 상수)에서 나온다. The demo는 내레이션 없는 실제 앱 화면 녹화로 "처음 보는 심사위원이 무엇을 하는지, 누구를 위한지, 어떻게 써 보는지"를 2분 안에 보여 준다. AI 사용은 "AI coding assistance was used in development; all code was reviewed and tested"로 공개한다.
- 확인 질문 8개(무엇을 하는가 / 누구를 위한가 / 어떻게 해보는가 / 링크 / 어떻게 만들었나 / 어떻게 검증했나 / 한계 / 다음 계획)가 두 글 모두에 답이 있는지 대조 완료. 빠진 항목 없음.

## 3단계 — 채점표 대입

### ConstructEd 2026 (LeapOn) — 대략 배점
| 항목 | 배점 | 대응 근거 | 판단 |
| --- | --- | --- | --- |
| Clarity and Significance of Educational Problem | 30% | 답 맞히기·지우기로 끝나는 학습 장면 → "diagnosis gap, not an effort gap" → 절차 대수의 오개념은 전이(분배·부호·상수)에 있다는 정의. 교사 1:30 현실. Understand and Diagnose 정합. | 강함 |
| Creativity and Originality | 25% | 풀이를 "동치 방정식의 사슬"로 보고 줄마다 상수배 판정+근 집합 비교, 40점 샘플 독립 검증, 부호·분배·상수·항등식·모순을 구분하는 진단 카드. | 강함 |
| Quality of Solution or Prototype | 25% | 의존성 없는 단일 페이지, 정확 유리수 다항식, 72 테스트/143 단언·CI·GitHub Pages, 라이브 링크, 2:00 실제 화면 녹화. | 강함 |
| Depth of Evaluation and Planning | 20% | 손계산 기준 테스트, 개발 중 잡은 파서·패널 버그 기록, 한계 명시, 학급 세트 채점 비교 → 연산 로깅 → 교실 모드 로드맵. | 좋음 (학생 실증 데이터는 아직 없음) |

### Syntax Hacks 2026 — 4기준
| 기준 | 대응 근거 | 판단 |
| --- | --- | --- |
| Real problem | "각 줄이 위 줄과 같은 방정식인지"를 확인해 주는 도구가 없어 학생이 답만 보고 지운다. 사용자(학생·교사·튜터·학부모)와 쓰는 장면이 첫 문단과 2분 영상에 그대로 나온다. | 강함 |
| The build | 파서→정확 유리수 다항식→동치 판정→근→샘플 검증→진단의 엔진, QuickJS로 배포 파일 그대로 72 테스트, DOM 스텁 UI 테스트, 배선 검사, CI·Pages. | 강함 |
| Originality | 상수배+근 집합 이중 판정, 40점 샘플 교차검증, 오개념 규칙 순서, x = -4 or x = 2 한 줄 처리, Copy link URL 복원. | 강함 |
| The demo | 내레이션 없는 2:00 라이브 화면 녹화: 분배 실수 → 부호 실수 → 이차방정식 → 분수 → 직접 타이핑·고장·한 글자 수정 → Copy report/Copy link → 링크 재열기. | 강함 |

## 판정
두 스토리 모두 제출 가능. 금지 기호·마크다운·템플릿 소제목 0건, 순수 ASCII, 사실 진술은 오늘 라이브 앱(v=3)과 테스트(72/143)로 확인한 내용과 일치한다.
