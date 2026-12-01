/**
 * CAFE ON Backend Configuration
 * Supports Google Drive ("My Drive/Cafe_on") via Apps Script Web App Bridge,
 * with automatic Local Demo Mode fallback when GAS_WEBAPP_URL is not yet configured.
 */

export const STORE_ID = 'default-store';
export const FIREBASE_SDK_VERSION = '11.0.2';

// Paste your deployed Google Apps Script Web App URL here (e.g. "https://script.google.com/macros/s/.../exec")
export const GAS_WEBAPP_URL = '';

export const firebaseConfig = {
  apiKey: 'AIzaSyCdekl9_2TPlww1yZKQjbQlLe6QfSXbvvI',
  authDomain: 'cafeon-smart-order.firebaseapp.com',
  projectId: 'cafeon-smart-order',
  storageBucket: 'cafeon-smart-order.firebasestorage.app',
  messagingSenderId: '593740239871',
  appId: '1:593740239871:web:499155f6b4c7d77b13cdca'
};

export const IS_DRIVE_MODE = Boolean(GAS_WEBAPP_URL && GAS_WEBAPP_URL.startsWith('https://'));
// Use Demo/Drive shared JSON store whenever Drive mode is active or Firestore is disabled
export const IS_DEMO_MODE = true;

const DEMO_STORAGE_KEY = 'cafeon_demo_db_v1';
const DEMO_CHANNEL_NAME = 'cafeon_demo_sync_v1';

// Standard Drink Option Groups (PRD B3)
const DRINK_OPTION_GROUPS = [
  {
    id: 'temp',
    name: '온도',
    required: true,
    choices: [
      { id: 'ice', name: 'ICE', extraPrice: 0 },
      { id: 'hot', name: 'HOT', extraPrice: 0 }
    ]
  },
  {
    id: 'size',
    name: '사이즈',
    required: true,
    choices: [
      { id: 'regular', name: 'Regular', extraPrice: 0 },
      { id: 'large', name: 'Large', extraPrice: 500 }
    ]
  },
  {
    id: 'shot',
    name: '샷 추가',
    required: false,
    choices: [
      { id: 'shot_0', name: '기본', extraPrice: 0 },
      { id: 'shot_1', name: '1샷 추가', extraPrice: 500 },
      { id: 'shot_2', name: '2샷 추가', extraPrice: 1000 }
    ]
  },
  {
    id: 'syrup',
    name: '시럽 추가',
    required: false,
    choices: [
      { id: 'syrup_0', name: '기본', extraPrice: 0 },
      { id: 'syrup_vanilla', name: '바닐라 시럽', extraPrice: 500 },
      { id: 'syrup_hazelnut', name: '헤이즐넛 시럽', extraPrice: 500 }
    ]
  }
];

const ICE_ONLY_OPTION_GROUPS = [
  {
    id: 'size',
    name: '사이즈',
    required: true,
    choices: [
      { id: 'regular', name: 'Regular', extraPrice: 0 },
      { id: 'large', name: 'Large', extraPrice: 500 }
    ]
  }
];

export function createInitialDemoDb() {
  const nowIso = new Date().toISOString();
  const tables = {};
  const tableNumbers = {};
  const sessions = {};
  for (let i = 1; i <= 10; i++) {
    const num = String(i).padStart(2, '0');
    const tableId = `table_${num}`;
    const sessionId = `sess_${num}_1`;
    tables[tableId] = {
      id: tableId,
      number: num,
      active: true,
      currentSessionId: sessionId,
      updatedAt: nowIso
    };
    tableNumbers[num] = { tableId };
    sessions[sessionId] = {
      id: sessionId,
      tableId,
      status: 'open',
      openedAt: nowIso,
      revision: 0
    };
  }

  const categories = {
    cat_coffee: { id: 'cat_coffee', name: '커피', sortOrder: 1, active: true },
    cat_latte: { id: 'cat_latte', name: '라떼', sortOrder: 2, active: true },
    cat_ade_tea: { id: 'cat_ade_tea', name: '에이드/티', sortOrder: 3, active: true },
    cat_dessert: { id: 'cat_dessert', name: '디저트', sortOrder: 4, active: true }
  };

  const rawMenus = [
    ['m01', 'cat_coffee', '아메리카노', 3500, '깊고 깔끔한 에스프레소 본연의 맛', DRINK_OPTION_GROUPS],
    ['m02', 'cat_coffee', '카페라떼', 4500, '고소한 우유와 에스프레소의 부드러운 조화', DRINK_OPTION_GROUPS],
    ['m03', 'cat_coffee', '바닐라라떼', 5000, '달콤한 바닐라 향이 감도는 라떼', DRINK_OPTION_GROUPS],
    ['m04', 'cat_coffee', '카푸치노', 4500, '풍성한 우유 거품이 올라간 클래식 커피', DRINK_OPTION_GROUPS],
    ['m05', 'cat_coffee', '카페모카', 5000, '진한 초콜릿과 에스프레소의 달콤한 만남', DRINK_OPTION_GROUPS],
    ['m06', 'cat_coffee', '콜드브루', 4500, '저온 추출로 깔끔하고 부드러운 풍미', ICE_ONLY_OPTION_GROUPS],
    ['m07', 'cat_coffee', '에스프레소', 3000, '진하게 추출한 정통 에스프레소', []],
    ['m08', 'cat_coffee', '카라멜마키아토', 5500, '달콤한 카라멜 드리즐과 부드러운 우유', DRINK_OPTION_GROUPS],
    ['m09', 'cat_latte', '딸기라떼', 5500, '상큼한 딸기 과육이 가득한 밀크 라떼', ICE_ONLY_OPTION_GROUPS],
    ['m10', 'cat_latte', '말차라떼', 5000, '쌉싸름한 제주 말차와 고소한 우유', DRINK_OPTION_GROUPS.slice(0, 2)],
    ['m11', 'cat_latte', '초코라떼', 5000, '진한 코코아 풍미의 달콤한 라떼', DRINK_OPTION_GROUPS.slice(0, 2)],
    ['m12', 'cat_ade_tea', '레몬에이드', 5500, '톡 쏘는 탄산과 상큼한 생레몬 에이드', ICE_ONLY_OPTION_GROUPS],
    ['m13', 'cat_ade_tea', '자몽에이드', 5500, '새콤달콤한 자몽의 청량한 맛', ICE_ONLY_OPTION_GROUPS],
    ['m14', 'cat_ade_tea', '복숭아아이스티', 4000, '달콤한 복숭아 향의 시원한 아이스티', ICE_ONLY_OPTION_GROUPS],
    ['m15', 'cat_ade_tea', '얼그레이', 4500, '은은한 베르가못 향이 퍼지는 홍차', DRINK_OPTION_GROUPS.slice(0, 2)],
    ['m16', 'cat_ade_tea', '캐모마일', 4500, '마음을 편안하게 해주는 허브티', DRINK_OPTION_GROUPS.slice(0, 2)],
    ['m17', 'cat_dessert', '딸기케이크', 6500, '부드러운 생크림과 신선한 딸기 케이크', []],
    ['m18', 'cat_dessert', '치즈케이크', 6000, '진하고 꾸덕한 뉴욕 스타일 치즈케이크', []],
    ['m19', 'cat_dessert', '크루아상', 3500, '겉은 바삭하고 속은 촉촉한 버터 크루아상', []],
    ['m20', 'cat_dessert', '쿠키', 2500, '초코칩이 콕콕 박힌 수제 쿠키', []]
  ];

  const menus = {};
  rawMenus.forEach(([id, categoryId, name, basePrice, description, optionGroups], idx) => {
    menus[id] = {
      id,
      categoryId,
      name,
      description,
      basePrice,
      imageId: null,
      active: true,
      soldOut: false,
      optionGroups,
      version: 1,
      sortOrder: idx + 1
    };
  });

  const devices = {
    demo_device_uid: {
      uid: 'demo_device_uid',
      tableId: 'table_01',
      active: true,
      updatedAt: nowIso
    }
  };

  return {
    settings: {
      name: '카페온 (CAFE ON)',
      logoImageId: null,
      openingTime: '09:00',
      closingTime: '22:00',
      orderEnabled: true,
      soundEnabled: true,
      timezone: 'Asia/Seoul'
    },
    devices,
    tables,
    tableNumbers,
    sessions,
    categories,
    menus,
    images: {},
    orders: {},
    audit: []
  };
}

// Drive / Local Sync State
let cachedDriveDb = null;
let drivePollTimer = null;
const demoListeners = new Set();
let broadcastChannel = null;

if (typeof BroadcastChannel !== 'undefined') {
  broadcastChannel = new BroadcastChannel(DEMO_CHANNEL_NAME);
  broadcastChannel.onmessage = () => {
    for (const fn of demoListeners) fn(getDemoDb());
  };
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DEMO_STORAGE_KEY) {
      for (const fn of demoListeners) fn(getDemoDb());
    }
  });
}

export async function callDriveBridge(action, payload = null) {
  if (!IS_DRIVE_MODE) return null;
  if (!payload) {
    const res = await fetch(`${GAS_WEBAPP_URL}?action=${encodeURIComponent(action)}`, { cache: 'no-store' });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Google Drive 연동 오류');
    return data;
  }
  const res = await fetch(GAS_WEBAPP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Google Drive 저장 오류');
  return data;
}

async function refreshDriveDb() {
  if (!IS_DRIVE_MODE) return;
  try {
    const res = await callDriveBridge('getState');
    if (res?.db) {
      cachedDriveDb = res.db;
      for (const fn of demoListeners) fn(cachedDriveDb);
    }
  } catch {
    // Keep last cached DB on transient network errors
  }
}

export function getDemoDb() {
  if (IS_DRIVE_MODE && cachedDriveDb) {
    return cachedDriveDb;
  }
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const initial = createInitialDemoDb();
  if (!IS_DRIVE_MODE) saveDemoDb(initial, false);
  return initial;
}

export function saveDemoDb(db, notify = true) {
  if (IS_DRIVE_MODE) {
    cachedDriveDb = db;
    callDriveBridge('saveDb', { db }).catch(() => {});
    if (notify) {
      for (const fn of demoListeners) fn(db);
    }
    return;
  }
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  if (notify) {
    if (broadcastChannel) broadcastChannel.postMessage({ updatedAt: Date.now() });
    for (const fn of demoListeners) fn(db);
  }
}

export function subscribeDemoDb(fn) {
  demoListeners.add(fn);
  if (IS_DRIVE_MODE) {
    if (cachedDriveDb) fn(cachedDriveDb);
    refreshDriveDb();
    if (!drivePollTimer) {
      drivePollTimer = setInterval(refreshDriveDb, 4000);
    }
  } else {
    fn(getDemoDb());
  }
  return () => {
    demoListeners.delete(fn);
    if (demoListeners.size === 0 && drivePollTimer) {
      clearInterval(drivePollTimer);
      drivePollTimer = null;
    }
  };
}

// Legacy Firebase Client stub (unused when IS_DEMO_MODE / Drive mode is active)
export async function getFirebaseClients() {
  return null;
}
