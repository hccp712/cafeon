import {
  IS_DEMO_MODE,
  STORE_ID,
  getDemoDb,
  saveDemoDb,
  subscribeDemoDb,
  getFirebaseClients
} from '../config/firebase-config.js';
import { validateTableNumber } from '../utils/validators.js';

/**
 * Subscribe to the current device's binding, assigned table, and open session.
 */
export function subscribeDeviceBinding(deviceUid, onChange) {
  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => {
      const device = db.devices[deviceUid] || null;
      if (!device || !device.active || !device.tableId) {
        onChange({ bound: false, deviceUid, device, table: null, session: null });
        return;
      }
      const table = db.tables[device.tableId] || null;
      const session = table?.currentSessionId ? db.sessions[table.currentSessionId] || null : null;
      if (!table || !table.active || !session || session.status !== 'open') {
        onChange({ bound: false, deviceUid, device, table, session: null });
        return;
      }
      onChange({ bound: true, deviceUid, device, table, session });
    });
  }

  let unsubDevice = () => {};
  let unsubTable = () => {};
  let unsubSession = () => {};
  let currentTableId = null;
  let currentSessionId = null;
  let latestDevice = null;
  let latestTable = null;
  let latestSession = null;

  const emit = () => {
    const valid =
      latestDevice?.active &&
      latestTable?.active &&
      latestSession?.status === 'open';
    onChange({
      bound: Boolean(valid),
      deviceUid,
      device: latestDevice,
      table: latestTable,
      session: latestSession
    });
  };

  getFirebaseClients().then(({ db, fsMod }) => {
    const devRef = fsMod.doc(db, `stores/${STORE_ID}/devices/${deviceUid}`);
    unsubDevice = fsMod.onSnapshot(
      devRef,
      (devSnap) => {
        latestDevice = devSnap.exists() ? devSnap.data() : null;
        if (!latestDevice?.active || !latestDevice?.tableId) {
          unsubTable();
          unsubSession();
          currentTableId = null;
          currentSessionId = null;
          latestTable = null;
          latestSession = null;
          emit();
          return;
        }
        if (currentTableId !== latestDevice.tableId) {
          unsubTable();
          currentTableId = latestDevice.tableId;
          const tblRef = fsMod.doc(db, `stores/${STORE_ID}/tables/${currentTableId}`);
          unsubTable = fsMod.onSnapshot(tblRef, (tblSnap) => {
            latestTable = tblSnap.exists() ? { id: tblSnap.id, ...tblSnap.data() } : null;
            const nextSid = latestTable?.currentSessionId || null;
            if (currentSessionId !== nextSid) {
              unsubSession();
              currentSessionId = nextSid;
              if (nextSid) {
                const sessRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${nextSid}`);
                unsubSession = fsMod.onSnapshot(sessRef, (sessSnap) => {
                  latestSession = sessSnap.exists() ? { id: sessSnap.id, ...sessSnap.data() } : null;
                  emit();
                });
              } else {
                latestSession = null;
                emit();
              }
            } else {
              emit();
            }
          });
        }
      },
      () => emit()
    );
  });

  return () => {
    unsubDevice();
    unsubTable();
    unsubSession();
  };
}

/**
 * Subscribe to all tables and devices (Admin only).
 */
export function subscribeTablesAdmin(onChange) {
  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => {
      const tables = Object.values(db.tables).sort((a, b) => a.number.localeCompare(b.number, 'ko'));
      const devices = Object.values(db.devices);
      onChange({ tables, devices, sessions: db.sessions });
    });
  }

  let tables = [];
  let devices = [];
  let unsubT = () => {};
  let unsubD = () => {};

  getFirebaseClients().then(({ db, fsMod }) => {
    unsubT = fsMod.onSnapshot(fsMod.collection(db, `stores/${STORE_ID}/tables`), (snap) => {
      tables = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.number.localeCompare(b.number, 'ko'));
      onChange({ tables, devices, sessions: {} });
    });
    unsubD = fsMod.onSnapshot(fsMod.collection(db, `stores/${STORE_ID}/devices`), (snap) => {
      devices = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      onChange({ tables, devices, sessions: {} });
    });
  });

  return () => {
    unsubT();
    unsubD();
  };
}

/**
 * Create a new table + initial open session (Admin only).
 */
export async function createTable(numberStr, existingTables) {
  const check = validateTableNumber(numberStr, existingTables);
  if (!check.valid) throw new Error(check.error);

  const tableId = `table_${Date.now()}`;
  const sessionId = `sess_${tableId}_1`;
  const nowIso = new Date().toISOString();

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    db.tables[tableId] = {
      id: tableId,
      number: check.normalized,
      active: true,
      currentSessionId: sessionId,
      updatedAt: nowIso
    };
    db.tableNumbers[check.normalized] = { tableId };
    db.sessions[sessionId] = {
      id: sessionId,
      tableId,
      status: 'open',
      openedAt: nowIso,
      revision: 0
    };
    saveDemoDb(db);
    return db.tables[tableId];
  }

  const { db, fsMod } = await getFirebaseClients();
  await fsMod.runTransaction(db, async (tx) => {
    const numRef = fsMod.doc(db, `stores/${STORE_ID}/tableNumbers/${check.normalized}`);
    const numSnap = await tx.get(numRef);
    if (numSnap.exists()) throw new Error(`테이블 번호 "${check.normalized}"이(가) 이미 존재합니다.`);

    const now = fsMod.serverTimestamp();
    tx.set(numRef, { tableId });
    tx.set(fsMod.doc(db, `stores/${STORE_ID}/tables/${tableId}`), {
      number: check.normalized,
      active: true,
      currentSessionId: sessionId,
      updatedAt: now
    });
    tx.set(fsMod.doc(db, `stores/${STORE_ID}/sessions/${sessionId}`), {
      tableId,
      status: 'open',
      openedAt: now,
      revision: 0
    });
  });
}

/**
 * Deactivate or reactivate a table (soft delete to protect order history).
 */
export async function setTableActive(tableId, active) {
  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    if (!db.tables[tableId]) throw new Error('테이블을 찾을 수 없습니다.');
    db.tables[tableId].active = Boolean(active);
    db.tables[tableId].updatedAt = new Date().toISOString();
    saveDemoDb(db);
    return;
  }
  const { db, fsMod } = await getFirebaseClients();
  await fsMod.updateDoc(fsMod.doc(db, `stores/${STORE_ID}/tables/${tableId}`), {
    active: Boolean(active),
    updatedAt: fsMod.serverTimestamp()
  });
}

/**
 * Bind or revoke a tablet device UID to a table (PRD F02).
 */
export async function bindDeviceToTable(deviceUid, tableId, active = true) {
  const uid = String(deviceUid ?? '').trim();
  if (!uid) throw new Error('기기 UID를 입력해 주세요.');

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    db.devices[uid] = {
      uid,
      tableId,
      active: Boolean(active),
      updatedAt: new Date().toISOString()
    };
    saveDemoDb(db);
    return;
  }

  const { db, fsMod } = await getFirebaseClients();
  await fsMod.setDoc(fsMod.doc(db, `stores/${STORE_ID}/devices/${uid}`), {
    tableId,
    active: Boolean(active),
    updatedAt: fsMod.serverTimestamp()
  });
}

/**
 * Close current session and open a fresh session (PRD F09).
 * Blocks reset if any non-cancelled order in the current session is not ready or not paid.
 */
export async function resetTableSession(tableId, actorUid = 'admin') {
  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    const table = db.tables[tableId];
    if (!table) throw new Error('테이블을 찾을 수 없습니다.');
    const oldSessionId = table.currentSessionId;
    const sessionOrders = Object.values(db.orders).filter((o) => o.sessionId === oldSessionId);

    const blocking = sessionOrders.find(
      (o) => o.status !== 'cancelled' && (o.status !== 'ready' || o.paymentStatus !== 'paid')
    );
    if (blocking) {
      throw new Error('미결제 또는 제조 미완료 주문이 남아 있어 테이블을 초기화할 수 없습니다.');
    }

    const nowIso = new Date().toISOString();
    if (db.sessions[oldSessionId]) {
      db.sessions[oldSessionId].status = 'closed';
      db.sessions[oldSessionId].closedAt = nowIso;
    }
    const newSessionId = `sess_${tableId}_${Date.now()}`;
    db.sessions[newSessionId] = {
      id: newSessionId,
      tableId,
      status: 'open',
      openedAt: nowIso,
      revision: 0
    };
    table.currentSessionId = newSessionId;
    table.updatedAt = nowIso;
    db.audit.push({
      id: `aud_${Date.now()}`,
      actorUid,
      action: 'reset_table_session',
      targetPath: `tables/${tableId}`,
      reason: `세션 종료(${oldSessionId}) 및 새 세션(${newSessionId}) 시작`,
      createdAt: nowIso
    });
    saveDemoDb(db);
    return newSessionId;
  }

  const { db, fsMod } = await getFirebaseClients();
  const tableRef = fsMod.doc(db, `stores/${STORE_ID}/tables/${tableId}`);
  const tableSnap = await fsMod.getDoc(tableRef);
  if (!tableSnap.exists()) throw new Error('테이블을 찾을 수 없습니다.');
  const oldSessionId = tableSnap.data().currentSessionId;

  const ordersSnap = await fsMod.getDocs(
    fsMod.collection(db, `stores/${STORE_ID}/sessions/${oldSessionId}/orders`)
  );
  for (const docSnap of ordersSnap.docs) {
    const o = docSnap.data();
    if (o.status !== 'cancelled' && (o.status !== 'ready' || o.paymentStatus !== 'paid')) {
      throw new Error('미결제 또는 제조 미완료 주문이 남아 있어 테이블을 초기화할 수 없습니다.');
    }
  }

  const newSessionId = `sess_${tableId}_${Date.now()}`;
  await fsMod.runTransaction(db, async (tx) => {
    const oldSessRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${oldSessionId}`);
    const oldSessSnap = await tx.get(oldSessRef);
    const now = fsMod.serverTimestamp();
    if (oldSessSnap.exists()) {
      tx.update(oldSessRef, { status: 'closed', closedAt: now });
    }
    tx.set(fsMod.doc(db, `stores/${STORE_ID}/sessions/${newSessionId}`), {
      tableId,
      status: 'open',
      openedAt: now,
      revision: 0
    });
    tx.update(tableRef, { currentSessionId: newSessionId, updatedAt: now });
  });
  return newSessionId;
}
