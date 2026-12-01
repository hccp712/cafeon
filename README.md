# 카페온 (CAFE ON)

테이블에서 주문하고 카운터에서 실시간으로 관리하는 **스마트 카페 주문 시스템** 웹앱입니다.  
프레임워크나 빌드 도구 없이 **순수 HTML5, CSS3, JavaScript(ES Modules)** 와 **Firebase** 기반으로 구현되었습니다.

## 저장소 구성

```text
cafeon/
├── cafe_on_prd_v2_0.md     # 서비스 기획 및 구현 명세 (PRD v2.0)
└── cafe-on/                # 웹앱 소스 코드
    ├── index.html          # 손님 테이블 태블릿 화면 (메뉴, 옵션, 장바구니, 주문 현황)
    ├── admin.html          # 카운터 관리자 화면 (로그인, 주문 대시보드, 테이블, 메뉴, 통계/CSV, 설정)
    ├── firebase.json       # Firebase Hosting / Firestore 설정
    ├── firestore.rules     # Firestore 보안 규칙
    ├── firestore.indexes.json
    ├── assets/             # CSS 디자인 시스템 및 기본 이미지
    └── js/                 # Firebase 설정, 서비스, 상태 관리, UI 컨트롤러, 유틸리티
```

## 주요 기능

- **손님 화면 (`cafe-on/index.html`)**
  - 고령층을 고려한 큰 글씨(`18px+`), `48×48px` 이상 터치 버튼, 색상+문자 병기 상태 배지
  - 카테고리별 메뉴 탐색, 필수/선택 옵션 및 수량(`1~20`) 선택 모달
  - 세션별 장바구니(`localStorage`) 및 중복 방지 주문 전송
  - 실시간 제조 상태(`주문 접수` → `제조 중` → `제조 완료` / `주문 취소`) 및 결제 상태 확인
- **관리자 화면 (`cafe-on/admin.html`)**
  - 이메일 / Google 로그인 및 관리자 허용 목록(`admins/{uid}`) 검증
  - 실시간 주문 대시보드, 신규 주문 Web Audio 알림음, 제조 상태 전이 및 취소 사유 기록
  - 테이블 추가/비활성화, 태블릿 기기 UID 연결, 미결제·미완료 차단 세션 초기화
  - 메뉴/품절 관리 및 이미지 자동 압축(`<canvas>` 40KiB 목표)
  - KST 기준 매출 통계(총결제액·환불액·순매출·인기 메뉴) 및 UTF-8 BOM CSV 내보내기

## 로컬 실행 방법

ES Modules는 `file://` 프로토콜에서 동작하지 않으므로 정적 웹 서버로 실행하세요.

```bash
cd cafe-on
npx serve .
```

- 손님 화면: `http://localhost:3000/index.html`
- 관리자 화면: `http://localhost:3000/admin.html`

> **로컬 데모 모드**: `cafe-on/js/config/firebase-config.js`의 `apiKey`가 `'YOUR_API_KEY'`인 경우 별도 Firebase 설정 없이도 초기 테이블 10개(`01`~`10`)와 메뉴 20종으로 동작하며, 두 브라우저 탭 간 실시간 동기화를 바로 테스트할 수 있습니다.

## Firebase 배포

1. `cafe-on/js/config/firebase-config.js`에 Firebase 프로젝트 설정값을 입력합니다.
2. Firestore `stores/default-store/admins/{uid}` 문서를 생성(`active: true`)합니다.
3. 아래 명령어로 규칙, 인덱스, 호스팅을 배포합니다.

```bash
cd cafe-on
firebase deploy --only firestore:rules,firestore:indexes,hosting
```
