# 카페온 (CAFE ON) — 웹앱 PRD v2.0

- 작성일: 2026-12-01 (v1.0 최초 작성: 2026-11-30)
- 기준: 웹앱 PRD 표준양식 v2.0 / PRD 실습 클라이언트 의뢰서 2번
- 상태: A단계 기획 승인 / B단계 바닐라 HTML·CSS·JS 구현 명세 확정
- 표기: [확정] 사용자 승인, [추천] 세부 구현 제안, [미정] 확인 필요, [해당 없음] 범위 제외

# A. 사용자 기획 단계

## 0. 기본 정보

| 항목 | 내용 |
|---|---|
| 앱 이름 | 카페온 (CAFE ON) [확정] |
| 한 줄 설명 | 테이블에서 주문하고 카운터에서 관리하는 스마트 카페 주문 시스템 |
| 제작 목적 | 주문 전달 오류와 대기시간을 줄이고 고령 고객도 쉽게 주문하도록 지원 |
| 개발환경 | 순수 HTML, CSS, JavaScript(ES Modules) + Firebase 기반 웹앱, Google Apps Script 미사용 [확정] |
| 대상 | 소규모 카페 손님 및 관리자 |
| 규모 | 초기 테이블 10개, 메뉴 20종; 관리자 확장 가능 [확정] |
| 작성일 | 2026-12-01 |

### 개발환경 표준 및 비용

프레임워크(React, Vite 등)나 빌드 도구 없이 **순수 HTML, CSS, JavaScript(ES Modules)**로 구현한다. 백엔드는 Firebase Authentication, Cloud Firestore, Firebase Hosting을 사용한다. 관리자 이메일/Google 로그인, 손님 별도 로그인 조작 없음. AI, OCR, 음성, 카메라 촬영은 이번 범위에 해당 없음. 메뉴 사진 Google Drive 우선 검토.

| 항목 | 내용 |
|---|---|
| 요금제 / 월 최대 비용 | Spark 무료 전용 / 0원 [확정] |
| 한도 초과 | 안내 후 해당 기능 중단; 수기 주문 대안 안내; 자동 유료 전환 금지 |
| 배포 | Firebase Hosting (정적 파일 배포) |
| 운영 규모 | 단일 매장, 10개 테이블, 관리자 PC 1대 초기 기준 [추천] |
| 예상 사용량 | 하루 100팀, 150건 주문, 30일 운영 가정 [추천]; 실제 측정 필요 |

## 1. 해결하고 싶은 문제

- 현재: 카운터 구두 주문에 따른 대기, 전달 누락, 메뉴 변경 반영 지연.
- 개선: 테이블별 사진 중심 주문, 카운터 실시간 확인, 제조 상태 공유.
- 기대: 손님이 직원 도움 없이 주문하고 관리자가 주문·결제·메뉴를 한 곳에서 관리한다.

## 2. 사용자

| 사용자 | 역할 | 기기 | 목적 | 접근 범위 |
|---|---|---|---|---|
| 손님 | 주문 | 테이블 태블릿 | 메뉴 탐색, 주문, 상태 확인 | 현재 테이블 이용 세션만 |
| 관리자 | 매장 운영 | 카운터 PC | 주문 처리, 결제 기록, 메뉴 및 테이블 설정 | 본 매장 전체 |

사용자 이야기: 손님은 사진과 큰 버튼으로 주문하고 싶다. 관리자는 주문을 즉시 확인하고 처리하고 싶다. 고령층을 고려해 큰 글씨, 명확한 버튼, 색상 외 문자 상태 표시를 제공한다.

## 3. 주요 기능

| ID | 기능 | 설명 | 역할 | 중요도 | 완료 기준 |
|---|---|---|---|---|---|
| F01 | 관리자 인증 | 이메일/Google 로그인 및 로그아웃 | 관리자 | 필수 | 등록된 관리자만 관리 화면 접근 |
| F02 | 테이블 연결 | 관리자 최초 태블릿 연결, 테이블 CRUD | 관리자 | 필수 | 초기 10개 및 추가 테이블 연결 가능 |
| F03 | 메뉴 조회 | 카테고리, 사진, 가격, 품절 | 손님 | 필수 | 변경된 메뉴 확인, 품절 주문 차단 |
| F04 | 메뉴 옵션 | 온도, 사이즈, 샷, 시럽 등 메뉴별 옵션 및 수량 | 손님 | 필수 | 허용 옵션과 추가 금액 정확히 표시 |
| F05 | 장바구니 | 담기, 수정, 삭제, 합계 | 손님 | 필수 | 옵션과 수량을 반영한 합계 일치 |
| F06 | 주문 전송 | 테이블별 주문 및 추가 주문 | 손님 | 필수 | 중복 없이 카운터에 실시간 표시 |
| F07 | 제조 관리 | 접수, 제조 중, 완료, 취소 및 알림 | 관리자 | 필수 | 태블릿 상태 연동 및 신규 주문 알림 |
| F08 | 주문 현황 | 현재 세션 주문 내역과 제조 상태 | 손님 | 필수 | 자신의 현재 세션만 확인 |
| F09 | 결제/초기화 | 외부 결제 확인 및 테이블 초기화 | 관리자 | 필수 | 미결제 건이 있으면 초기화 차단 |
| F10 | 메뉴 관리 | 메뉴/카테고리/사진/가격/옵션/품절 CRUD | 관리자 | 필수 | 주문 화면 반영, 과거 주문 금액 유지 |
| F11 | 기록 및 통계 | 일별·월별 매출, 인기 메뉴, 주문 조회 | 관리자 | 필수 | 결제 완료 기준 정확한 집계 |
| F12 | CSV 내보내기 | 주문 및 매출 기록 다운로드 | 관리자 | 필수 | 한글과 금액이 정확한 CSV |
| F13 | 환경 설정 | 이름, 로고, 알림음, 영업시간 | 관리자 | 필수 | 설정 저장 및 화면 반영 |

## 4. 입력 정보

| 입력 | 방식 | 필수 여부 | 예시 |
|---|---|---|---|
| 관리자 계정 | 이메일/비밀번호 또는 Google | 필수 | 등록 계정 |
| 테이블 번호 | 관리자 텍스트 입력 | 필수 | 03 |
| 메뉴명/카테고리/가격 | 텍스트/선택/정수 | 필수 | 카페라떼/커피/4500 |
| 메뉴 사진 | 파일 선택 | 선택 | JPEG, PNG, WebP |
| 옵션 및 추가금 | 선택/정수 | 메뉴별 | ICE, Large +500 |
| 수량 | 숫자 버튼 | 필수 | 1~20 [추천] |
| 상태 | 관리자 선택 | 필수 | 제조 중 |
| 결제 확인 | 관리자 버튼 | 해당 시 필수 | 카운터 결제 완료 |
| 취소 사유 | 관리자 입력 | 취소 시 필수 [추천] | 고객 요청 |
| 설정 | 텍스트/파일/시간/토글 | 선택 | CAFE ON, 09:00~21:00 |

## 5. 기능 동작 규칙

1. 관리자만 태블릿과 테이블을 연결한다. 손님은 번호를 변경할 수 없다.
2. 손님은 사진 중심 메뉴를 보고 해당 메뉴에 설정된 옵션만 선택한다. 필수 옵션 누락 시 담기 불가.
3. 장바구니는 메뉴·옵션·수량을 표시한다. 합계는 `(기본가 + 옵션 추가금 합계) × 수량`의 총합이다. 금액은 원 단위 정수.
4. 주문 직전 메뉴 활성 여부, 품절, 가격, 옵션, 세션 유효성을 재확인한다. 변경이 있으면 다시 확인받는다.
5. 주문 전송 성공 확인 후 장바구니를 비운다. 추가 주문은 동일 이용 세션에 별도 주문 ID로 기록한다.
6. 제조 상태: 접수 → 제조 중 → 제조 완료. 취소는 관리자만 가능하며 사유를 남긴다. 결제 상태는 별도 관리한다.
7. 결제는 카운터 외부에서 진행하고 앱은 결제 확인만 기록한다. 선결제 및 추가 주문은 각 주문의 결제 상태로 관리한다. 부분 결제는 제외 [추천].
8. 초기화는 모든 미취소 주문이 제조 및 결제 완료된 경우만 허용 [추천]. 신규 세션을 생성하고 과거 주문은 보존한다.
9. 메뉴/테이블 삭제는 기존 기록의 참조를 보호하기 위해 비활성화 방식으로 처리 [추천]. 결제된 주문 취소는 실제 외부 환불 확인 및 관리자 정정 기록 후 가능 [추천].
10. 영업시간은 안내 및 신규 주문 허용 여부에 반영 [추천]; 기존 주문 조회는 유지한다.

### 예외 상황

- 빈 장바구니, 음수 가격, 중복 테이블 번호, 필수 옵션 누락: 검증 및 안내.
- 품절/가격 변경: 재확인, 이전 금액으로 주문하지 않음.
- 네트워크 오류: 주문 전송 중 상태 표시, 확정 불명 시 같은 주문 ID 조회 후 재시도, 임의 성공 표시 금지.
- 권한 거부/세션 만료: 주문 중단, 관리자 호출 또는 재연결 안내.
- 사진 오류: 기본 이미지 표시, 이전 사진 유지.
- 한도 초과: 자동 재시도 반복 금지, 관리자 안내 및 수기 주문.
- 결제 정정: 외부 결제/환불과 앱 기록을 혼동하지 않도록 확인창 표시.

## 6. 데이터 저장

| 항목 | 내용 |
|---|---|
| 저장 장소 | Firestore; 메뉴 원본 사진 Drive 우선 검토, 표시용 대안 B3 참조 |
| 저장 구조 | 매장 설정, 관리자, 기기 연결, 테이블, 세션, 메뉴, 사진, 주문 |
| 수정/삭제 | 관리자 권한; 과거 주문 스냅샷 보존; 명시적 삭제만 허용 |
| 저장 계정 | 매장 관리자 소유 Firebase 및 Drive; 계정/폴더 ID 개발 시 설정 [미정] |
| 보존 및 백업 | 관리자 삭제 전까지 보존 [확정]; 정기 CSV 및 제한적 JSON 백업 [추천] |
| 내보내기 | 관리자 CSV, 브라우저 다운로드 |

예시: `O-001 / 테이블 03 / 카페라떼 ICE / 1개 / 4500원 / 제조 중 / 미결제`.

## 7. 화면 구성

| ID | 화면 | 구성 | 기능 | 역할 | 진입 파일 / 뷰 |
|---|---|---|---|---|---|
| S01 | 손님 메인 | 사진 카드, 카테고리, 품절, 테이블 번호 | F03 | 손님 | `index.html` (`#view-menu`) |
| S02 | 메뉴 상세 | 옵션, 수량, 가격 | F04,F05 | 손님 | `index.html` (`#modal-option`) |
| S03 | 장바구니 | 수정, 삭제, 합계, 주문 확인 | F05,F06 | 손님 | `index.html` (`#view-cart`) |
| S04 | 주문 현황 | 주문 목록, 제조 상태, 추가 주문 | F08,F06 | 손님 | `index.html` (`#view-status`) |
| S05 | 관리자 로그인 | 이메일/Google 로그인 | F01 | 관리자 | `admin.html` (`#view-login`) |
| S06 | 관리자 대시보드 | 신규 주문, 알림, 상태 변경 | F07 | 관리자 | `admin.html` (`#view-orders`) |
| S07 | 메뉴 관리 | 사진, 카테고리, 가격, 옵션, 품절 | F10 | 관리자 | `admin.html` (`#view-menu-admin`) |
| S08 | 테이블 관리 | 추가/연결/결제/초기화 | F02,F09 | 관리자 | `admin.html` (`#view-tables`) |
| S09 | 기록 및 통계 | 일별·월별 매출, 인기 메뉴, CSV | F11,F12 | 관리자 | `admin.html` (`#view-reports`) |
| S10 | 환경 설정 | 이름, 로고, 영업시간, 알림음 | F13 | 관리자 | `admin.html` (`#view-settings`) |

## 8. 사용자 이용 흐름

- 손님: 연결된 태블릿(`index.html`) → 메뉴 → 옵션 및 수량 → 장바구니 → 주문 확정 → 제조 상태 → 추가 주문 또는 카운터 결제.
- 관리자: 로그인(`admin.html`) → 대시보드 → 주문 접수 확인 → 제조 중 → 제조 완료 → 외부 결제 확인 → 초기화.
- 관리자 설정: 로그인(`admin.html`) → 메뉴/테이블/환경 설정 → 저장 → 손님 화면 실시간 반영.

## 9. UI 디자인

| 항목 | 내용 |
|---|---|
| 분위기 | 따뜻하고 세련된 카페, 사진 중심 |
| 색상 | 아이보리 `#FAF6EF`, 베이지 `#E8D8C3`, 브라운 `#6B4532`, 딥그린 `#304D3C` |
| 글씨 | 한국어 기본, 손님 본문 `18px` 이상 권장, 가격과 주요 버튼 `20px` 이상 [추천] |
| 버튼 | 둥근 모서리, 최소 `48×48 CSS px` 터치 영역 [추천] |
| 배치 | 태블릿 가로 3열, 모바일 1~2열, 관리자 PC 사이드바+대시보드 [추천] |
| 모바일 | PC/태블릿/스마트폰 반응형 지원 |
| 접근성 | 키보드, 포커스 표시, 명도 대비, 이미지 대체텍스트, 상태 문자 병기 |
| 상태 | 로딩, 빈 목록, 품절, 오류, 성공, 권한 없음, 오프라인 |
| 참고 | 기존 대화의 CAFE ON 메뉴 화면 예시; 실제 이미지 에셋 미확정 |

## 10. 개발 우선순위 및 제외 범위

| 단계 | 내용 |
|---|---|
| 1차 | 폴더 구조 세팅 및 F01~F10 핵심 주문·운영 흐름 |
| 2차 | F11~F13 통계·CSV·설정 및 반응형 UI 보강 (이번 PRD 범위 내) |
| 이후 | POS/키오스크 연동, 온라인 결제, 세트 할인/추천/시즌 기능, 다매장 |

AI/Gemini, OCR, 음성 입력, 카메라 촬영, 온라인 결제, 부분 결제는 이번 개발 제외. POS와의 매출 자동 대조도 제외.

## 11. 보안 및 관리

손님 이름/전화번호 등 개인정보는 수집하지 않는다. 관리자 인증과 별도 역할 허용 목록을 적용하고 손님 기기는 무인 인증 및 테이블 바인딩을 사용한다. 화면 숨김에 의존하지 않고 Firestore Rules로 접근을 제한한다. API 비밀 키와 OAuth 토큰은 DB·소스·로그에 저장하지 않는다. 가상 데이터로 검증하며 사용자별 접근, 주문 위변조, 기록 삭제 및 백업을 검증한다. 손님 세션 초기화 시 이전 주문 접근이 차단되어야 한다.

## 12. 개발 완료 기준

- [ ] 지정된 순수 HTML·CSS·JS 폴더 및 파일 구조대로 생성 완료
- [ ] F01~F13 개별 완료 기준 통과
- [ ] 초기 테이블 10개 및 메뉴 20개, 추가 및 비활성화 검증
- [ ] 주문·추가 주문·제조 상태·결제·초기화의 실제 두 기기 연동 확인
- [ ] 메뉴 변경/품절/가격 계산/중복 요청/오프라인/한도 대응 검증
- [ ] 권한 없는 직접 DB 읽기·쓰기·가격 조작 차단
- [ ] PC, Android, iPhone/iPad 지원 브라우저 확인
- [ ] CSV 및 통계 검증, 무료 요금제 유지
- [ ] 실제 Hosting 배포 주소 검증 및 미검증/실패 항목 보고

# B. AI 개발 명세 단계

> 다음은 기획 승인에 따른 바닐라 HTML·CSS·JavaScript 구현 명세이다. 실제 코드 생성 시 B1의 폴더 구조와 파일 명세를 그대로 따른다.

## B1. 앱 구조, 기술 구성 및 폴더/파일 설계

별도 빌드 단계가 없는 정적 웹 구조로 구성하며, 브라우저 네이티브 **ES Modules (`<script type="module">`)** 와 Firebase Modular SDK(CDN 또는 로컬 vendor 고정 버전)를 사용한다. 손님용 진입점(`index.html`)과 관리자용 진입점(`admin.html`)을 분리하고, 각 HTML 내부에서 URL 해시(`#orders`, `#menu`, `#tables`, `#reports`, `#settings`) 또는 섹션 전환으로 하위 화면을 표시한다. 별도 유료 서버, Cloud Functions, Apps Script 사용 금지.

| 요소 | 기술 | 역할 | 비용·제약 / 대안 |
|---|---|---|---|
| 프론트 | 순수 HTML5 + CSS3 + JavaScript (ES Modules) [확정] | 빌드 없는 반응형 UI | 정적 파일 직접 배포 |
| 인증 | Firebase Auth 이메일/Google 및 익명 인증 | 관리자/기기 식별 | 관리자 허용 목록 별도 |
| DB | Cloud Firestore | 주문 및 실시간 구독 | Rules, 트랜잭션, 무료 한도 |
| 사진 | Drive 원본 우선, Firestore 별도 압축 이미지 문서 대안 | 메뉴 사진 | B3 승인 필요 |
| 배포 | Firebase Hosting (`public: "."`) | HTTPS 정적 파일 | Spark |
| 테스트 | Firebase Emulator Suite, 브라우저 단위/통합 테스트 | 규칙 및 UI 검증 | 로컬 |

### 표준 폴더 구조 및 생성 파일 명세

AI 개발 시 반드시 아래 폴더 구조와 파일 역할에 맞추어 파일을 생성한다.

```text
cafe-on/
├── index.html                  # [손님 엔트리] S01(메뉴), S02(옵션 모달), S03(장바구니), S04(주문현황)
├── admin.html                  # [관리자 엔트리] S05(로그인), S06(대시보드), S07(메뉴), S08(테이블), S09(통계), S10(설정)
├── firebase.json               # Firebase Hosting(public: "."), Firestore Rules/Indexes 경로 설정
├── firestore.rules             # Firestore 보안 규칙 (B5 명세 반영)
├── firestore.indexes.json      # Firestore 복합 인덱스 정의
├── README.md                   # 로컬 실행, Emulator 테스트, Firebase 설정 및 배포 가이드
├── assets/
│   ├── css/
│   │   ├── reset.css           # 브라우저 기본 스타일 초기화 및 box-sizing 설정
│   │   ├── tokens.css          # 색상(#FAF6EF, #E8D8C3, #6B4532, #304D3C), 폰트 크기(18px/20px+), 간격 변수
│   │   ├── layout.css          # 반응형 그리드(태블릿 3열, 모바일 1~2열, PC 사이드바), 공통 헤더/네비게이션
│   │   ├── components.css      # 48x48px 이상 버튼, 모달, 토스트, 상태 배지(문자 병기), 로딩/빈 상태 UI
│   │   ├── order.css           # 손님 메뉴 카드, 옵션 선택, 장바구니 하단/패널, 주문 현황 스타일
│   │   └── admin.css           # 관리자 대시보드 카드, 테이블 관리 그리드, 통계 차트/표, 설정 폼 스타일
│   └── images/
│       └── default-menu.svg    # 메뉴 사진 미등록 또는 로드 실패 시 기본 대체 이미지
└── js/
    ├── config/
    │   └── firebase-config.js  # Firebase 앱 초기화(apiKey 등), SDK 버전 고정 import, storeId 상수
    ├── services/
    │   ├── auth-service.js     # 관리자 이메일/Google 로그인·로그아웃, 손님 익명 Auth 및 기기 UID 조회
    │   ├── table-service.js    # 테이블 CRUD, 태블릿 UID 바인딩, 세션 생성/종료(초기화) 트랜잭션
    │   ├── menu-service.js     # 카테고리·메뉴·옵션·품절 실시간 구독 및 관리자 CRUD, 이미지 압축 저장
    │   ├── order-service.js    # 주문 배치 생성(revision 연동), 중복 방지, 제조 상태 전이, 결제 상태 업데이트
    │   ├── report-service.js   # 기간별(KST) 매출·환불·순매출 및 인기 메뉴 집계 로직
    │   └── settings-service.js # 매장명, 로고, 영업시간, 주문 허용 여부, 알림음 설정 구독 및 저장
    ├── state/
    │   └── cart-store.js       # 세션별 장바구니 상태 관리(localStorage 연동), 옵션·수량·총액 계산
    ├── ui/
    │   ├── order-app.js        # index.html 메인 컨트롤러 (S01~S04 렌더링 및 이벤트 바인딩)
    │   ├── admin-app.js        # admin.html 메인 컨트롤러 (인증 가드, 해시 라우팅, S05~S10 렌더링)
    │   └── dom-helpers.js      # 모달 열기/닫기, 토스트 알림, Web Audio API 알림음 재생, 안전 DOM 생성(XSS 방지)
    └── utils/
        ├── format.js           # KRW 원화 정수 포맷, KST 날짜/시간 포맷, 상태 코드→한글 라벨 변환
        ├── validators.js       # 가격·수량(1~20)·필수 옵션·테이블 번호 중복·영업시간 입력 검증
        └── csv.js              # UTF-8 BOM 추가, 쉼표/줄바꿈 이스케이프, 수식 시작 문자(=,+,-,@) 방어 다운로드
```

공식 확인(2026-11-30): Firestore 무료 DB 1개, 1 GiB, 읽기 50,000/일, 쓰기·삭제 각 20,000/일, 송신 10 GiB/월. 자동 백업/복원, TTL은 무료 범위가 아님. Hosting 및 Auth 세부 한도는 개발 시작 시 공식 가격표에서 다시 확인하여 기록. Spark 유지, 결제 계정 연결 금지.

사용량 가정: 150 주문/일 × 3개 품목 × 품목당 약 10회 읽기/5회 쓰기 = 4,500 읽기/2,250 쓰기. 메뉴 초기 조회 100세션×20개=2,000 읽기. 사진 캐시 미적용 시 100×20×40KiB≈78MiB/일(약 2.3GiB/30일). 관리자 구독, 규칙 종속 읽기, 재연결, 이미지 변경, 통계 조회는 추가 발생하므로 실제 계측 필수. 예상치이지 보장 아님.

## B2. 기능 명세서

| 기능/화면 | 선행 | 입력·처리·출력 | 담당 JS 모듈 | 오류 및 완료 기준 |
|---|---|---|---|---|
| F01/S05 | Auth 활성화 | 인증→관리자 UID 허용 목록 검사→관리 진입 | `auth-service.js`, `admin-app.js` | 비관리자 거부, 로그아웃 |
| F02/S08 | 관리자 | 번호 중복 방지, 익명 기기 UID 승인, 세션 생성 | `table-service.js`, `admin-app.js` | 미승인 기기 거부, 재연결 |
| F03/S01 | 연결 유효 | 활성 메뉴 실시간 조회, 사진 지연 로드 | `menu-service.js`, `order-app.js` | 품절 표시, 실패 대체 이미지 |
| F04/S02 | 메뉴 활성 | 옵션 그룹과 선택 개수 확인, 수량 계산 | `cart-store.js`, `validators.js` | 비허용 옵션 차단 |
| F05/S03 | 현재 세션 | 장바구니 로컬 상태, 합계 계산 | `cart-store.js`, `format.js` | 변경/빈 값 검증 |
| F06/S03 | 현재 세션 | 주문 배치 생성, 동일 요청 ID 재사용 | `order-service.js`, `order-app.js` | 가격·품절·중복 검증, 서버 확정 후 성공 |
| F07/S06 | 관리자 | 상태 전이, 신규 스냅샷 감지 알림 | `order-service.js`, `dom-helpers.js` | 잘못된 전이 거부, 알림음 실패 시 시각 알림 |
| F08/S04 | 현재 세션 | 해당 세션 주문만 구독 | `order-service.js`, `order-app.js` | 초기화 이후 접근 차단 |
| F09/S08 | 관리자 | 주문별 결제 확인, 세션 종료·새 세션 생성 | `table-service.js`, `order-service.js` | 미완료/미결제 차단, 정정 로그 |
| F10/S07 | 관리자 | 메뉴/옵션/가격/사진 저장 및 비활성화 | `menu-service.js`, `validators.js` | 참조 무결성, 과거 스냅샷 유지 |
| F11/S09 | 관리자 | 기간 및 결제 상태별 조회·집계 | `report-service.js`, `format.js` | KST 경계 및 환불 정정 반영 |
| F12/S09 | 관리자 | 조회 결과 CSV 생성, UTF-8 BOM | `csv.js`, `report-service.js` | 파일 다운로드, 수식 삽입 방지 |
| F13/S10 | 관리자 | 매장명, 로고, 영업시간, 알림 설정 | `settings-service.js`, `admin-app.js` | 입력 검증 및 실시간 반영 |

## B3. 데이터 구조 및 파일 관리

모든 경로는 `stores/{storeId}` 하위, 단일 매장 ID 고정. 아래 필드에서 `?`는 선택, 그 외 필수. 서버 시간은 `Timestamp`, 금액은 KRW 정수, 문서 ID는 문자열. 접근 범위는 B5 적용.

| 컬렉션/ID | 목적 | 필드명: 타입 및 조건 |
|---|---|---|
| `settings/main` | 설정 | `name:string, logoImageId?:string, openingTime:string HH:mm, closingTime:string HH:mm, orderEnabled:bool, soundEnabled:bool, timezone:string Asia/Seoul` |
| `admins/{uid}` | 권한 | `active:bool, createdAt:Timestamp`; 최초 콘솔 등록 |
| `devices/{uid}` | 태블릿 연결 | `tableId:string, active:bool, updatedAt:Timestamp`; 관리자만 쓰기 |
| `tables/{tableId}` | 테이블 | `number:string 고유, active:bool, currentSessionId:string, updatedAt:Timestamp` |
| `tableNumbers/{number}` | 번호 고유성 | `tableId:string`; 테이블 변경과 원자적 갱신 |
| `sessions/{sessionId}` | 이용 세션 | `tableId:string, status:open/closed, openedAt:Timestamp, closedAt?:Timestamp, revision:int` |
| `categories/{id}` | 분류 | `name:string, sortOrder:int, active:bool` |
| `menus/{id}` | 메뉴 | `categoryId:string, name:string, description?:string, basePrice:int>=0, imageId?:string, active:bool, soldOut:bool, optionGroups:map/list, version:int, sortOrder:int` |
| `images/{id}` | 표시용 사진 | `mimeType:string, dataBase64:string, byteSize:int, driveFileId?:string, updatedAt:Timestamp`; 관리자 쓰기 |
| `sessions/{sid}/orders/{oid}` | 주문 | `deviceUid:string, tableId:string, createdAt:Timestamp, status:received/preparing/ready/cancelled, paymentStatus:unpaid/paid/refunded, paidAt?:Timestamp, cancelledAt?:Timestamp, cancelReason?:string, lineCount:int, updatedAt:Timestamp` |
| `sessions/{sid}/orders/{oid}/items/{itemId}` | 주문 품목 | `menuId:string, menuVersion:int, nameSnapshot:string, basePrice:int, optionSnapshot:map, optionExtra:int, quantity:int 1~20, lineTotal:int, createdAt:Timestamp` |
| `audit/{id}` | 관리자 정정 | `actorUid:string, action:string, targetPath:string, reason?:string, createdAt:Timestamp` |

옵션은 메뉴별 최대 4개 그룹 [추천], 그룹 ID, 표시명, 필수 여부, 선택지 ID·이름·추가금(0 이상)으로 정의; 1그룹당 최대 1개 선택. 초기 온도, 사이즈, 샷, 시럽 그룹. 샷/시럽 미선택은 추가금 0. 단일 주문 최대 5개 품목 [추천: 규칙 접근 한도 검증 후 조정]; 더 많은 메뉴는 추가 주문. 품목은 서로 다른 ID로 저장하며 주문 합계는 검증된 품목 합으로 계산하고 클라이언트 제공 총액을 신뢰하지 않는다.

주문 생성은 세션 `revision` 변경과 같은 원자적 배치로 수행하고, 규칙에서 `getAfter`를 이용해 헤더/품목의 동시 생성과 현재 세션 확인, 고정 품목 슬롯 1~5의 존재/`lineCount` 일치를 검증하는 설계를 추천한다. Rules 접근 호출 제한(단일 요청 10, 원자적 다중 요청 총 20 및 개별 한도)에 맞는지 Emulator로 검증하고 초과 시 품목 상한을 줄인다. 이 검증을 통과하기 전 주문 기능 공개 금지. 세션 종료와 주문 생성은 동일 `revision` 경합을 이용해 트랜잭션으로 충돌 방지; 종료 전 미완료 주문 재조회 및 `revision` 확인. 악성 기기의 `revision` 단독 변경도 금지하도록 규칙 테스트 필요.

인덱스 후보: 메뉴 `active/categoryId/sortOrder`, 주문 collection group의 `createdAt/status` 및 `paymentStatus/paidAt`. 관리자 기간 조회는 커서 페이지네이션, 열린 세션만 실시간 구독. 손님은 현재 세션 하위만 조회. 종료 세션 기록은 일반 구독에서 제외.

### 사진 저장 방식 [추천/승인 필요]

Drive 원본 보관을 우선 검토한다. 관리자 명시적 OAuth 동의와 최소 `drive.file` 범위로 업로드 가능 여부를 확인한다. Drive `thumbnailLink`는 단기 링크이며 브라우저 CORS 제약이 있어 손님 이미지 URL로 직접 사용하는 방식은 채택하지 않는다. 무료 전용 대안: 관리자 브라우저(`menu-service.js` 내 `<canvas>` 리사이징 유틸)에서 사진을 리사이즈하여 WebP/JPEG 40KiB 목표, 최대 80KiB로 압축 후 별도 Firestore `images/{id}` 문서에 저장; 원본은 관리자 Drive 폴더 `CAFE_ON/menu-originals`에 수동 보관 또는 승인된 Drive API 연동. 로고도 동일 방식. 이미지 ID로 연결하고 메뉴 목록 문서에는 이미지 본문을 저장하지 않는다. Drive 토큰은 브라우저 메모리에만 유지하며 손님에게 전달 금지. 이미지 교체 실패 시 이전 참조 유지, 참조 없는 이미지 관리자 정리. Drive 원본 저장이 필수 자동화인지 여부 및 대안은 개발 전 승인 필요.

초기 데이터(가상 메뉴, 가격은 추천안): 아메리카노 3500, 카페라떼 4500, 바닐라라떼 5000, 카푸치노 4500, 카페모카 5000, 콜드브루 4500, 에스프레소 3000, 카라멜마키아토 5500, 딸기라떼 5500, 말차라떼 5000, 초코라떼 5000, 레몬에이드 5500, 자몽에이드 5500, 복숭아아이스티 4000, 얼그레이 4500, 캐모마일 4500, 딸기케이크 6500, 치즈케이크 6000, 크루아상 3500, 쿠키 2500. 음료별 허용 옵션을 설정하고 디저트에는 음료 옵션을 적용하지 않는다. 테이블 01~10. 사진은 사용권 확보 에셋 또는 기본 이미지(`assets/images/default-menu.svg`).

## B4. 화면·동작·이동 명세

| 화면 | 진입 파일 / 해시 | 진입 조건 | 조작 → 이동 | 오류/빈 상태 |
|---|---|---|---|---|
| S01 | `index.html#menu` | 연결된 현재 세션 | 메뉴→S02, 장바구니→S03, 주문→S04 | 미연결 관리자 호출 |
| S02 | `index.html` (모달) | 선택 메뉴 존재 | 옵션/수량→담기→S01 또는 S03 | 품절/변경 안내 |
| S03 | `index.html#cart` | 현재 세션 | 수정/삭제/확정→S04 | 빈 목록/전송 실패 |
| S04 | `index.html#status` | 현재 세션 | 추가 주문→S01 | 주문 없음/초기화→S01 |
| S05 | `admin.html#login` | 관리자 미인증 | 이메일/Google→S06 | 인증 실패/권한 없음 |
| S06 | `admin.html#orders` | 관리자 | 상태 변경, 사이드바→S07~S10 | 주문 없음/오프라인 |
| S07 | `admin.html#menu` | 관리자 | 메뉴 추가/편집/사진/품절→저장 | 파일/가격 오류 |
| S08 | `admin.html#tables` | 관리자 | 테이블 연결/결제/초기화→확인 | 미결제/중복 번호 |
| S09 | `admin.html#reports` | 관리자 | 기간 선택/검색/CSV | 기록 없음 |
| S10 | `admin.html#settings` | 관리자 | 설정/저장/로그아웃→S05 | 잘못된 시간/저장 실패 |

장바구니는 세션 ID별 `localStorage`에 저장(`cart-store.js`), 초기화 때 삭제. 전송 중 버튼 잠금, 뒤로 가기 시 요청 상태 유지 및 재조회. 관리자 페이지 변경 시 미저장 확인. 알림음은 브라우저 사용자 제스처 후 활성화하며 무음이어도 시각 알림 제공. DOM 렌더링 시 사용자 입력값은 `textContent`로 바인딩하여 XSS를 원천 차단한다(`dom-helpers.js`).

## B5. 권한·보안·외부 연동

| 역할 | 자원 | 읽기 | 생성 | 수정 | 삭제 | 조건 |
|---|---|---|---|---|---|---|
| 미인증 | 모든 DB | 거부 | 거부 | 거부 | 거부 | 기본 거부 |
| 미승인 익명 기기 | 주문/메뉴 | 거부 | 거부 | 거부 | 거부 | 관리자가 UID 등록 |
| 승인 기기 | 메뉴/사진/설정 | 허용 | 거부 | 거부 | 거부 | 활성 연결, 공개용 필드만 |
| 승인 기기 | 자체 연결/현재 세션 | 제한 | 거부 | revision만 제한 | 거부 | 자신의 UID, 현재 세션 |
| 승인 기기 | 현재 주문/품목 | 허용 | 제한 | 거부 | 거부 | 신규 주문 배치만 |
| 관리자 | 매장 운영 데이터 | 허용 | 허용 | 제한 허용 | 제한 허용 | admins UID active 확인 |
| 관리자 | 관리자 역할 목록 | 자체 확인 | 거부 | 거부 | 거부 | 최초/추가 권한 부여는 콘솔 |

태블릿(`index.html`)은 익명 Auth UID를 유지하고, 화면에 표시된 UID를 관리자 PC(`admin.html`)에서 직접 확인해 테이블과 연결한다 [추천]. 손님 로그인 UI 없음. 기기 분실 시 `devices.active=false`로 즉시 권한 철회. 재설치/캐시 삭제 시 재승인. 태블릿 브라우저에 관리자 인증 세션을 남기지 않는다. 다른 테이블 ID 입력/URL 변조로 주문 접근 금지. 고객이 쓸 수 있는 필드는 allowlist 적용, 메뉴 버전·옵션·가격·품절·수량을 Rules에서 검증. 관리자 결제·제조 상태 전이는 명시적 허용 전이만. 초기 상태는 `received/unpaid` 고정. 기록 삭제는 확인 및 관련 품목 정리 후 처리; 관리자 오삭제 방지용 확인 UI. 직접 요청 테스트 필수. 손님용 설정에 관리자 개인 연락처 등 비공개 필드를 넣지 않는다.

클라이언트 기반 Spark 설계는 신뢰 서버의 강력한 속도 제한이나 결제 검증을 제공하지 않는다. 물리적으로 관리되는 태블릿을 전제로 하고 외부 공개 주문은 범위 제외. App Check 적용 가능 여부 검토, 적용하더라도 인증/Rules 대체 불가. 주문 폭주 및 인증 남용 대응은 기기 비활성화와 수기 운영. 무료 제약 내 안전한 규칙 구현이 불가능하면 유료 전환 없이 기능 범위를 조정하고 승인받는다.

## B6. 기기·브라우저 및 배포 조건

| 환경 | 지원 | 검증 |
|---|---|---|
| PC | Windows Chrome/Edge 최신 안정판 | 관리자 주문/CSV/인증, ES Modules 동작 |
| Android | Chrome 최신 안정판, 태블릿 | 가로/세로, 터치, 익명 인증 유지 |
| iPhone/iPad | Safari 최신 안정판 | 반응형, 인증, 음향 제약, 다운로드 |

HTTPS, Auth 승인 도메인 및 OAuth redirect, 팝업 차단 시 리디렉션 대안 검토. 실제 브라우저별 다운로드 위치는 기기 설정에 의존하므로 임의 경로 저장을 약속하지 않는다. 카메라/마이크 권한 불필요. 오프라인 주문은 지원하지 않으며 서버 확정 없이는 성공 표시 금지. 로컬 개발 시 ES Modules CORS 정책 준수를 위해 정적 웹 서버(`firebase emulators:start` 또는 `npx serve`)로 실행한다.

## B7. 단계별 개발 순서

| 단계 | 대상 | 생성/검증 대상 파일 | 완료 기준 |
|---|---|---|---|
| 1 | 기반 구조, Auth, F01/F02, Rules | `firebase.json`, `firestore.rules`, `assets/css/*`, `js/config/*`, `js/services/auth-service.js`, `js/services/table-service.js` | 폴더 구조 생성 및 Emulator 권한 테스트 통과 |
| 2 | F03~F06, F08, F10 | `index.html`, `js/services/menu-service.js`, `js/services/order-service.js`, `js/state/cart-store.js`, `js/ui/order-app.js` | 가격 검증 및 주문 배치/조회 통과 |
| 3 | F07/F09 | `admin.html`, `js/ui/admin-app.js`, `js/ui/dom-helpers.js` | 두 기기 실시간 상태 및 초기화 경합 검증 |
| 4 | F11~F13, 사진 대안, 반응형 UI | `js/services/report-service.js`, `js/services/settings-service.js`, `js/utils/*` | 통계/CSV/사진/설정 테스트 |
| 5 | Hosting 배포 및 종합 검증 | `README.md`, `firestore.indexes.json` | 실제 URL, 기기 테스트, 무료 한도 확인 |

## B8. 테스트 및 검증 명세

모든 실제 결과는 미실행. 개발 시 성공 증거(스크린샷/로그/테스트 결과)를 첨부한다.

| ID | 기능 | 조건/실행 | 기대 결과 | 상태 |
|---|---|---|---|---|
| T01 | F01 | 허용 이메일/Google 및 비관리자 로그인 | 관리자만 진입 | 미실행 |
| T02 | F02 | 10개 테이블, 신규/중복 번호, 재연결 | 고유 번호 및 기기 권한 | 미실행 |
| T03 | F03/F10 | 가격 변경, 품절 전환 | 실시간 반영, 주문 차단 | 미실행 |
| T04 | F04/F05 | 4500+500 옵션, 수량 2 | 10000원, 미허용 옵션 차단 | 미실행 |
| T05 | F06 | 주문 2회 클릭/네트워크 응답 유실 | 동일 ID 1건만 생성 | 미실행 |
| T06 | F06 | 직접 SDK로 가격/옵션/수량/헤더 조작 | Rules 거부 | 미실행 |
| T07 | F06/F08 | 다른 테이블 및 종료 세션 직접 접근 | 거부 | 미실행 |
| T08 | F07 | 제조 상태 전이 및 알림 | 두 기기 표시 일치, 역전이 거부 | 미실행 |
| T09 | F09 | 선결제, 추가 주문, 미결제 초기화 | 미결제 차단, 상태 분리 | 미실행 |
| T10 | F09/F06 | 초기화와 주문 동시 실행 | 주문 유실/이전 세션 노출 없음 | 미실행 |
| T11 | F10 | 사진 오류 및 메뉴 비활성화 | 이전 사진 유지, 과거 가격 보존 | 미실행 |
| T12 | F11 | 결제 4500+3500, 미결제 5000, 환불 3500 | 순매출 4500 (동일 기간 환불 가정) | 미실행 |
| T13 | F12 | 한글, 쉼표, 수식 시작 문자 | 정상 CSV 및 수식 삽입 방지 | 미실행 |
| T14 | F13 | 영업시간/로고/알림 설정 | 적용 및 오류 안내 | 미실행 |
| T15 | 전체 | PC/Android/iOS 실제 기기 | 가독성·기능 정상 | 미실행 |
| T16 | 전체 | 오프라인/한도 도달 모의 오류 | 실패 안내, 중복 없음, 과금 없음 | 미실행 |
| T17 | F02/F06 | 기기 권한 철회, `revision` 단독 변경 및 배치 누락 | 접근/조작 차단 | 미실행 |
| T18 | 전체 | Hosting URL 및 Spark 콘솔 확인 | 승인된 범위만 배포 | 미실행 |

통계 기준 [추천]: KST 결제일 기준 총결제액, 환불일 기준 환불액, `순매출=총결제액−환불액`. 환불 이력은 `audit` 또는 별도 정정 레코드로 원금·시각을 보존; 기간별 환불과 원결제 이력을 분리하여 집계. 인기 메뉴는 취소/환불 제외 결제 품목 수량 기준. 앱 기록은 실제 외부 결제를 관리자가 정확히 입력한 경우에만 실제 매출과 일치한다.

샘플: 테이블 10개, 메뉴 20개, 관리자 가상 계정, 승인/미승인 기기 각 1개, 정상/취소/환불/미결제 가상 주문. 테스트 초기화는 Emulator 데이터만 사용.

## B9. 개발 전 확인 및 인계

- [ ] Firebase 프로젝트, 관리자 UID, Auth 제공자, Hosting 도메인 준비
- [ ] 무료 한도 및 사진 저장 대안 확인·승인, Firebase JS SDK 버전 고정
- [ ] 데이터 계약, 원자적 주문 규칙 접근 호출 한도 및 초기화 경쟁 검증
- [ ] 이미지 사용권 및 원본 Drive 폴더 확인
- [ ] 테스트 기기/가상 데이터 준비, 실매장 배포 전 안전성 확인
- [ ] 관리자 CSV/JSON 백업·복원 절차 및 기록 삭제 정책 검토
- [ ] 최종 인계 시 전체 폴더/파일 소스, 실행/배포 절차, Rules, 인덱스, 테스트 증거, 미해결 문제 제공

### 공식 확인 출처

- Firebase 가격표: https://firebase.google.com/pricing
- Spark 요금제: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- Firestore 한도: https://firebase.google.com/docs/firestore/quotas
- Firestore 과금: https://firebase.google.com/docs/firestore/pricing
- Firebase Auth: https://firebase.google.com/docs/auth
- Drive 파일 및 썸네일 제약: https://developers.google.com/workspace/drive/api/reference/rest/v3/files
- Drive 권한 범위: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- 개발 시 추가 검증할 문서: https://firebase.google.com/docs/firestore/security/rules-conditions ; https://firebase.google.com/docs/firestore/manage-data/transactions

### 변경 기록

| 버전 | 날짜 | 변경 | 상태 |
|---|---|---|---|
| 1.0 | 2026-11-30 | 승인된 A단계 및 B단계 구현 추천안 작성 | 기획 승인, 기술 검토 대기 |
| 2.0 | 2026-12-01 | 프론트엔드 스택을 순수 HTML·CSS·JavaScript(ES Modules)로 확정하고 표준 폴더 구조 및 파일별 생성 명세(B1, B2, B4, B7) 반영 | 개발 착수 가능 |

# 13. AI 개발 인계 프롬프트

이 PRD v2.0을 기준으로 개발하라. 프론트엔드는 프레임워크나 빌드 도구 없이 **순수 HTML5, CSS3, JavaScript(ES Modules)**로 구현하며, **B1에 정의된 폴더 구조와 파일 명세를 그대로 생성**하라. 승인된 기능과 무료 전용 조건을 유지하고 B9의 미정 사항을 먼저 확인하라. 메뉴 사진 대안과 권한/주문 무결성 검증을 우선 수행하라. 승인 범위 밖 기능이나 유료 서비스는 추가하지 말라. B7의 단계별 순서에 따라 파일을 작성하고 테스트 결과와 실제 실패 및 미검증 항목을 기록한 뒤 실제 배포 URL에서 검증하고 완료 보고하라.