# 카페온 (CAFE ON)

순수 HTML5, CSS3, JavaScript(ES Modules) + Firebase 기반 스마트 카페 테이블 주문 웹앱입니다.

## 폴더 구조

- `index.html` — 손님 테이블 태블릿 화면 (S01 메뉴, S02 옵션 모달, S03 장바구니, S04 주문 현황)
- `admin.html` — 카운터 관리자 화면 (S05 로그인, S06 주문 대시보드, S07 메뉴 관리, S08 테이블/결제 관리, S09 기록/통계/CSV, S10 환경 설정)
- `firebase.json`, `firestore.rules`, `firestore.indexes.json` — Firebase Hosting 및 Firestore 보안 규칙/인덱스
- `assets/css/` — `reset.css`, `tokens.css`, `layout.css`, `components.css`, `order.css`, `admin.css`
- `assets/images/default-menu.svg` — 기본 대체 이미지
- `js/config/firebase-config.js` — Firebase 설정 및 로컬 데모 모드 지원
- `js/services/` — Auth, Table, Menu, Order, Report, Settings 서비스
- `js/state/cart-store.js` — 세션별 장바구니 상태 관리 (`localStorage`)
- `js/ui/` — `order-app.js`, `admin-app.js`, `dom-helpers.js`
- `js/utils/` — `format.js`, `validators.js`, `csv.js`

## 로컬 실행 방법

ES Modules는 `file://` 프로토콜에서 동작하지 않으므로 정적 웹 서버로 실행하세요.

```bash
cd cafe-on
npx serve .
```

- 손님 화면: `http://localhost:3000/index.html`
- 관리자 화면: `http://localhost:3000/admin.html`

## 로컬 데모 모드 vs 실제 Firebase 연동

- `js/config/firebase-config.js`의 `apiKey`가 `'YOUR_API_KEY'`인 경우 자동으로 **로컬 데모 모드**로 동작합니다.
  - 초기 테이블 `01`~`10`, 메뉴 `20종`, 데모 기기(`demo_device_uid` → 테이블 `01`)가 자동 생성되며 `BroadcastChannel`/`localStorage`를 통해 손님 화면과 관리자 화면이 실시간 동기화됩니다.
- 실제 Firebase 프로젝트 연동 시 `js/config/firebase-config.js`에 프로젝트 설정값을 입력하고, Firestore `stores/default-store/admins/{uid}` 문서를 생성한 뒤 배포하세요.

```bash
firebase deploy --only firestore:rules,firestore:indexes,hosting
```
