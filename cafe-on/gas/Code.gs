/**
 * CAFE ON — Google Drive ("My Drive/Cafe_on") Apps Script Web App Bridge
 * Deploy as Web App:
 *   - Execute as: Me (hccp712@gmail.com)
 *   - Who has access: Anyone
 *
 * Folder structure auto-created in Google Drive:
 *   My Drive/
 *     Cafe_on/
 *       db/
 *         store-db.json
 *       menu-images/
 *       reports/
 */

const ROOT_FOLDER_NAME = 'Cafe_on';
const DB_SUBFOLDER = 'db';
const IMAGES_SUBFOLDER = 'menu-images';
const REPORTS_SUBFOLDER = 'reports';
const DB_FILENAME = 'store-db.json';
const ADMIN_EMAIL = 'hccp712@gmail.com';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'ping';
  try {
    if (action === 'ping') {
      return jsonResponse({ ok: true, service: 'CAFE ON Drive Bridge', folder: ROOT_FOLDER_NAME });
    }
    if (action === 'getState') {
      const db = readDb_();
      return jsonResponse({ ok: true, db });
    }
    if (action === 'getImage') {
      const fileId = e.parameter.fileId;
      if (!fileId) return jsonResponse({ ok: false, error: 'Missing fileId' });
      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      const base64 = Utilities.base64Encode(blob.getBytes());
      return jsonResponse({
        ok: true,
        mimeType: blob.getContentType(),
        dataBase64: 'data:' + blob.getContentType() + ';base64,' + base64
      });
    }
    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;

    if (action === 'saveDb') {
      writeDb_(body.db);
      return jsonResponse({ ok: true });
    }

    if (action === 'placeOrder') {
      const db = readDb_();
      const order = body.order;
      if (!order || !order.id) return jsonResponse({ ok: false, error: 'Invalid order' });
      if (db.orders[order.id]) {
        return jsonResponse({ ok: true, order: db.orders[order.id], deduplicated: true });
      }
      const sess = db.sessions[order.sessionId];
      if (!sess || sess.status !== 'open' || sess.tableId !== order.tableId) {
        return jsonResponse({ ok: false, error: '현재 테이블 이용 세션이 종료되었거나 유효하지 않습니다.' });
      }
      sess.revision = (sess.revision || 0) + 1;
      db.orders[order.id] = order;
      writeDb_(db);
      return jsonResponse({ ok: true, order });
    }

    if (action === 'uploadImage') {
      const folders = ensureFolders_();
      const dataUrl = String(body.dataBase64 || '');
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return jsonResponse({ ok: false, error: 'Invalid base64 image' });
      const mimeType = match[1];
      const bytes = Utilities.base64Decode(match[2]);
      const ext = mimeType.split('/')[1] || 'webp';
      const fileName = (body.fileName || ('menu_' + Date.now())) + '.' + ext;
      const blob = Utilities.newBlob(bytes, mimeType, fileName);
      const file = folders.images.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return jsonResponse({
        ok: true,
        fileId: file.getId(),
        url: 'https://lh3.googleusercontent.com/d/' + file.getId()
      });
    }

    if (action === 'saveReport') {
      const folders = ensureFolders_();
      const fileName = String(body.fileName || ('report_' + Date.now() + '.csv'));
      const content = String(body.content || '');
      const existing = folders.reports.getFilesByName(fileName);
      while (existing.hasNext()) {
        existing.next().setTrashed(true);
      }
      const file = folders.reports.createFile(fileName, content, MimeType.CSV);
      return jsonResponse({ ok: true, fileId: file.getId(), fileName: file.getName(), url: file.getUrl() });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function ensureFolders_() {
  const root = getOrCreateFolder_(DriveApp.getRootFolder(), ROOT_FOLDER_NAME);
  const db = getOrCreateFolder_(root, DB_SUBFOLDER);
  const images = getOrCreateFolder_(root, IMAGES_SUBFOLDER);
  const reports = getOrCreateFolder_(root, REPORTS_SUBFOLDER);
  return { root, db, images, reports };
}

function getOrCreateFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function readDb_() {
  const folders = ensureFolders_();
  const it = folders.db.getFilesByName(DB_FILENAME);
  if (!it.hasNext()) {
    const initial = createInitialDb_();
    folders.db.createFile(DB_FILENAME, JSON.stringify(initial, null, 2), MimeType.PLAIN_TEXT);
    return initial;
  }
  const text = it.next().getBlob().getDataAsString('UTF-8');
  return JSON.parse(text);
}

function writeDb_(db) {
  const folders = ensureFolders_();
  const it = folders.db.getFilesByName(DB_FILENAME);
  const json = JSON.stringify(db, null, 2);
  if (it.hasNext()) {
    it.next().setContent(json);
  } else {
    folders.db.createFile(DB_FILENAME, json, MimeType.PLAIN_TEXT);
  }
}

function createInitialDb_() {
  const nowIso = new Date().toISOString();
  const tables = {};
  const tableNumbers = {};
  const sessions = {};
  for (let i = 1; i <= 10; i++) {
    const num = (i < 10 ? '0' : '') + i;
    const tableId = 'table_' + num;
    const sessionId = 'sess_' + num + '_1';
    tables[tableId] = { id: tableId, number: num, active: true, currentSessionId: sessionId, updatedAt: nowIso };
    tableNumbers[num] = { tableId: tableId };
    sessions[sessionId] = { id: sessionId, tableId: tableId, status: 'open', openedAt: nowIso, revision: 0 };
  }
  const drinkOpts = [
    { id: 'temp', name: '온도', required: true, choices: [{ id: 'ice', name: 'ICE', extraPrice: 0 }, { id: 'hot', name: 'HOT', extraPrice: 0 }] },
    { id: 'size', name: '사이즈', required: true, choices: [{ id: 'regular', name: 'Regular', extraPrice: 0 }, { id: 'large', name: 'Large', extraPrice: 500 }] },
    { id: 'shot', name: '샷 추가', required: false, choices: [{ id: 'shot_0', name: '기본', extraPrice: 0 }, { id: 'shot_1', name: '1샷 추가', extraPrice: 500 }, { id: 'shot_2', name: '2샷 추가', extraPrice: 1000 }] },
    { id: 'syrup', name: '시럽 추가', required: false, choices: [{ id: 'syrup_0', name: '기본', extraPrice: 0 }, { id: 'syrup_vanilla', name: '바닐라 시럽', extraPrice: 500 }, { id: 'syrup_hazelnut', name: '헤이즐넛 시럽', extraPrice: 500 }] }
  ];
  const iceOpts = [
    { id: 'size', name: '사이즈', required: true, choices: [{ id: 'regular', name: 'Regular', extraPrice: 0 }, { id: 'large', name: 'Large', extraPrice: 500 }] }
  ];
  const rawMenus = [
    ['m01', 'cat_coffee', '아메리카노', 3500, '깊고 깔끔한 에스프레소 본연의 맛', drinkOpts],
    ['m02', 'cat_coffee', '카페라떼', 4500, '고소한 우유와 에스프레소의 부드러운 조화', drinkOpts],
    ['m03', 'cat_coffee', '바닐라라떼', 5000, '달콤한 바닐라 향이 감도는 라떼', drinkOpts],
    ['m04', 'cat_coffee', '카푸치노', 4500, '풍성한 우유 거품이 올라간 클래식 커피', drinkOpts],
    ['m05', 'cat_coffee', '카페모카', 5000, '진한 초콜릿과 에스프레소의 달콤한 만남', drinkOpts],
    ['m06', 'cat_coffee', '콜드브루', 4500, '저온 추출로 깔끔하고 부드러운 풍미', iceOpts],
    ['m07', 'cat_coffee', '에스프레소', 3000, '진하게 추출한 정통 에스프레소', []],
    ['m08', 'cat_coffee', '카라멜마키아토', 5500, '달콤한 카라멜 드리즐과 부드러운 우유', drinkOpts],
    ['m09', 'cat_latte', '딸기라떼', 5500, '상큼한 딸기 과육이 가득한 밀크 라떼', iceOpts],
    ['m10', 'cat_latte', '말차라떼', 5000, '쌉싸름한 제주 말차와 고소한 우유', drinkOpts.slice(0, 2)],
    ['m11', 'cat_latte', '초코라떼', 5000, '진한 코코아 풍미의 달콤한 라떼', drinkOpts.slice(0, 2)],
    ['m12', 'cat_ade_tea', '레몬에이드', 5500, '톡 쏘는 탄산과 상큼한 생레몬 에이드', iceOpts],
    ['m13', 'cat_ade_tea', '자몽에이드', 5500, '새콤달콤한 자몽의 청량한 맛', iceOpts],
    ['m14', 'cat_ade_tea', '복숭아아이스티', 4000, '달콤한 복숭아 향의 시원한 아이스티', iceOpts],
    ['m15', 'cat_ade_tea', '얼그레이', 4500, '은은한 베르가못 향이 퍼지는 홍차', drinkOpts.slice(0, 2)],
    ['m16', 'cat_ade_tea', '캐모마일', 4500, '마음을 편안하게 해주는 허브티', drinkOpts.slice(0, 2)],
    ['m17', 'cat_dessert', '딸기케이크', 6500, '부드러운 생크림과 신선한 딸기 케이크', []],
    ['m18', 'cat_dessert', '치즈케이크', 6000, '진하고 꾸덕한 뉴욕 스타일 치즈케이크', []],
    ['m19', 'cat_dessert', '크루아상', 3500, '겉은 바삭하고 속은 촉촉한 버터 크루아상', []],
    ['m20', 'cat_dessert', '쿠키', 2500, '초코칩이 콕콕 박힌 수제 쿠키', []]
  ];
  const menus = {};
  rawMenus.forEach(function (r, idx) {
    menus[r[0]] = {
      id: r[0], categoryId: r[1], name: r[2], basePrice: r[3], description: r[4],
      imageId: null, active: true, soldOut: false, optionGroups: r[5], version: 1, sortOrder: idx + 1
    };
  });
  return {
    settings: {
      name: '카페온 (CAFE ON)', logoImageId: null, openingTime: '09:00', closingTime: '22:00',
      orderEnabled: true, soundEnabled: true, timezone: 'Asia/Seoul', adminEmail: ADMIN_EMAIL
    },
    devices: { demo_device_uid: { uid: 'demo_device_uid', tableId: 'table_01', active: true, updatedAt: nowIso } },
    tables: tables,
    tableNumbers: tableNumbers,
    sessions: sessions,
    categories: {
      cat_coffee: { id: 'cat_coffee', name: '커피', sortOrder: 1, active: true },
      cat_latte: { id: 'cat_latte', name: '라떼', sortOrder: 2, active: true },
      cat_ade_tea: { id: 'cat_ade_tea', name: '에이드/티', sortOrder: 3, active: true },
      cat_dessert: { id: 'cat_dessert', name: '디저트', sortOrder: 4, active: true }
    },
    menus: menus,
    images: {},
    orders: {},
    audit: []
  };
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
