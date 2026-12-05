# Architecture Limits & Safety Record (설계 결정 및 한계 기록표)

> **목적:** 프로젝트의 인프라 한계, 감당 가능한 최대 규모, 구조 교체 임계점(Trigger), 반복 패치 경보, 배포 전 필수 체크리스트를 한곳에 기록합니다.  
> **갱신 규칙:** 인프라·데이터 소스·렌더링 엔진·배포 구성이 바뀌거나 새로운 한계가 발견되면 **같은 커밋에서 반드시 이 문서를 갱신**합니다.

- **프로젝트명:** `mini-2d-game-lab` (3D World Globe Atlas + Mobile Mini-Game Lab)
- **최종 점검일:** `2026-12-05`
- **현재 운영 단계:** 프로토타입 / 공개 웹 배포 (`dev-gomas`, `mini-2d-game-lab`)
- **목표 규모:** 정적 클라이언트 웹 앱 (PC & 모바일 브라우저, 동시 접속 제한 없음 — CDN 정적 서빙)

---

## 1. 인프라 구성 및 외부 서비스 한도 (Infra & Quota Limits)

| 영역 | 사용 서비스 / 플랜 | 공식 핵심 한도 | 현재 최대 부하 추정치 | 한도 점유율 / 상태 |
| :--- | :--- | :--- | :--- | :--- |
| **호스팅 / 정적 CDN** | Vercel Hobby (무료) — `dev-gomas` 및 `mini-2d-game-lab` 2개 프로젝트가 동일 `main` 브랜치에 연결 | Fast Data Transfer 100GB/월, 빌드 6,000분/월 | 초기 Globe 청크 ~380KB gzip 기준 월 25만+ 순방문 가능 | 🟢 정상 (< 1%) |
| **지도 / 국가 데이터 API** | 없음 (100% 정적 번들 내장: `world-atlas/countries-50m.json` + `countries.json`) | 외부 호출 0건 (비용·레이트리밋·CORS 장애 없음) | 0 req/s | 🟢 정상 (0%) |
| **폰트 (Google Fonts)** | Google Fonts (`Inter`, `Fira Code`) | 비상업/웹 무료 CDN | 브라우저 캐시 활용, 실패 시 시스템 폰트 폴백 | 🟢 정상 |

> ⚠️ **동시 배포 주의:** 현재 `SteadyBuilder/mini-2d-game-lab` 저장소의 `main` 브랜치에 Vercel의 **`dev-gomas`**와 **`mini-2d-game-lab`** 프로젝트가 함께 연동되어 있어, `main` 푸시 시 두 프로젝트가 동시에 재배포됩니다.

---

## 2. 현재 구조가 버티는 최대 규모 & 교체 임계점 (Hard Limits & Triggers)

| 항목 | 현재 설계 전제 | 감당 가능 상한 | 🔴 구조 교체 트리거 (이 조건 넘으면 재설계) |
| :--- | :--- | :--- | :--- |
| **지도 해상도 & 경계 데이터** | `world-atlas` 50m TopoJSON (gzip ~227KB) + 절차적 CanvasTexture (데스크톱 4096px / 모바일 2048px) | 전 세계 196개국 경계 + 수도 핀 단일 드로우콜(`InstancedMesh`) | 도시·행정구역·도로 단위 줌인 필요 시 벡터 타일 서버(Mapbox/PMTiles)로 전환 |
| **모바일 WebGL 메모리 / FPS** | `devicePixelRatio` 최대 2 제한, 탭 백그라운드(`visibilitychange`) 및 허브 전환 시 렌더 루프 일시정지, Phaser·Three.js 동적 분할 로딩 | 중저가 모바일(iOS Safari / Android Chrome) 60fps 목표 | 3D 오브젝트/텍스처 추가 후 저사양 모바일에서 30fps 미만 또는 WebGL Context Lost 반복 시 |
| **국가 정보 범위** | 정적 JSON (`countries.json`) — 196개국 나라명(한/영), 수도명(한/영), 대륙, 좌표, 국기 | 수백~수천 개 정적 레코드 | 실시간 통계(환율·날씨·실시간 뉴스)·사용자 퀴즈 랭킹 저장 도입 시 백엔드/DB 추가 |

---

## 3. 3회 패치 중단 룰 감시 목록 (3-Patch Circuit Breaker Watchlist)

| 영역 / 서브시스템 | 최근 누적 패치 수 | 반복 증상 요약 | 상태 | 다음 조치 |
| :--- | :---: | :--- | :---: | :--- |
| **3D World Globe (`src/globe`)** | `0` | 신규 구축 | 🟢 정상 | - |
| **Phaser 2D Mini-Games (`src/scenes`)** | `0` | 지연 로딩 분리 유지 | 🟢 정상 | - |

---

## 4. 신규 기능 완료 시 교차 체크리스트 (Feature Cross-Check)

- [x] **실제 연결 경로(E2E Wiring):** 지구본 클릭(핀/폴리곤) · 검색창 · 대륙 필터 · 국가 목록 · 랜덤 탐험 → 3D 테두리 하이라이트 + 수도 비콘 + 정보 카드 + URL 해시(`#country=XX`)까지 전체 연결 확인
- [x] **뷰 전환 격리:** 3D 지구본 ↔ 미니게임 허브 ↔ 2D 게임 전환 시 비활성 렌더 루프(`requestAnimationFrame`) 일시정지 및 청크 지연 로딩 분리
- [x] **모바일 & 저사양 환경:** 터치 드래그 vs 탭 판별(`7px` 임계값 + 멀티터치 핀치 제외), Safe-Area 패딩, 모바일 2048px 텍스처 캡, 백그라운드 일시정지 대응

---

## 5. 배포 전 최종 게이트 (Pre-Deploy Gate)

- [x] **프로덕션 빌드 통과:** `npm run build` (`tsc && vite build`) 무오류 확인
- [x] **`dev` vs `prod` 분기 점검:** 개발 전용 우회 코드 없음, 정적 번들 내 모든 지도·국가 데이터 자급
- [x] **실배포 커밋 작성자 & 반영 검증:** `git config user.name`/`user.email`이 저장소 소유자(`SteadyBuilder` / `46985561+SteadyBuilder@users.noreply.github.com`)와 일치하는지 확인 후 `git push` 및 GitHub Commit Status의 `Vercel – dev-gomas` 배포 성공 검증

---

## 6. 주요 설계 결정 이력 (Architecture Decision Log)

| 날짜 | 결정 사항 | 선택 이유 | 알려진 한계 / 트레이드오프 |
| :--- | :--- | :--- | :--- |
| `2026-12-05` | Three.js + `world-atlas` 50m TopoJSON 기반 절차적 지구본 텍스처 채택 | 외부 타일/이미지 CDN 의존성을 0으로 만들어 CORS·비용·장애 위험을 제거하고, 클릭 판정과 3D 국경선 하이라이트를 동일 토폴로지로 정확히 일치시킴 | 위성 사진 실사 질감 대신 지도 제작(Cartographic) 스타일이며, 50m 해상도에서 초소형 도서국(투발루)은 폴리곤 없이 수도 핀으로만 선택됨 |
| `2026-12-05` | 지구본을 기본 진입 화면으로 두고 Phaser 3 미니게임 허브를 동적 청크로 분리 | 접속 즉시 3D 지구본을 보여주면서도 기존 15종 미니게임을 보존하고 초기 로딩 크기를 최소화 | `main` 브랜치가 `dev-gomas`와 `mini-2d-game-lab` 두 Vercel 프로젝트에 동시 반영됨 |
