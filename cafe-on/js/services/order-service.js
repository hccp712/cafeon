import {
  IS_DEMO_MODE,
  IS_DRIVE_MODE,
  STORE_ID,
  callDriveBridge,
  getDemoDb,
  saveDemoDb,
  subscribeDemoDb,
  getFirebaseClients
} from '../config/firebase-config.js';
import { MAX_ORDER_LINES, validateMenuOptions, validateQuantity } from '../utils/validators.js';

const ALLOWED_STATUS_TRANSITIONS = {
  received: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['cancelled'],
  cancelled: []
};

/**
 * Place an order atomically with idempotent orderId and session revision increment (PRD F06, B3).
 */
export async function placeOrder({ orderId, sessionId, tableId, deviceUid, cartItems, menusMap }) {
  if (!orderId) throw new Error('주문 요청 ID가 누락되었습니다.');
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error('장바구니가 비어 있습니다.');
  }
  if (cartItems.length > MAX_ORDER_LINES) {
    throw new Error(`한 번에 최대 ${MAX_ORDER_LINES}개 품목까지 주문할 수 있습니다.`);
  }

  // Re-validate every line against live menu data
  const validatedItems = cartItems.map((line, idx) => {
    const liveMenu = menusMap[line.menuId];
    if (!liveMenu || !liveMenu.active) {
      throw new Error(`"${line.nameSnapshot}" 메뉴가 판매 종료되었습니다.`);
    }
    if (liveMenu.soldOut) {
      throw new Error(`"${liveMenu.name}" 메뉴가 품절되었습니다. 장바구니에서 제거해 주세요.`);
    }
    if (liveMenu.basePrice !== line.basePrice || (liveMenu.version || 1) !== line.menuVersion) {
      throw new Error(`"${liveMenu.name}" 메뉴 가격 또는 정보가 변경되었습니다. 다시 담아 주세요.`);
    }
    const qtyCheck = validateQuantity(line.quantity);
    if (!qtyCheck.valid) throw new Error(qtyCheck.error);
    const optCheck = validateMenuOptions(liveMenu.optionGroups || [], line.optionSnapshot || {});
    if (!optCheck.valid) throw new Error(optCheck.error);

    const lineTotal = (liveMenu.basePrice + optCheck.optionExtra) * qtyCheck.value;
    return {
      itemId: String(idx + 1),
      menuId: liveMenu.id,
      menuVersion: liveMenu.version || 1,
      nameSnapshot: liveMenu.name,
      basePrice: liveMenu.basePrice,
      optionSnapshot: line.optionSnapshot || {},
      optionExtra: optCheck.optionExtra,
      quantity: qtyCheck.value,
      lineTotal
    };
  });

  const totalAmount = validatedItems.reduce((sum, i) => sum + i.lineTotal, 0);

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    // Idempotency check
    if (db.orders[orderId]) {
      return db.orders[orderId];
    }
    const sess = db.sessions[sessionId];
    if (!sess || sess.status !== 'open' || sess.tableId !== tableId) {
      throw new Error('현재 테이블 이용 세션이 종료되었거나 유효하지 않습니다.');
    }
    const nowIso = new Date().toISOString();
    sess.revision = (sess.revision || 0) + 1;

    const orderDoc = {
      id: orderId,
      sessionId,
      deviceUid,
      tableId,
      tableNumber: db.tables[tableId]?.number || tableId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'received',
      paymentStatus: 'unpaid',
      lineCount: validatedItems.length,
      totalAmount,
      items: validatedItems
    };
    if (IS_DRIVE_MODE) {
      const res = await callDriveBridge('placeOrder', { order: orderDoc });
      db.orders[orderId] = res.order || orderDoc;
      return db.orders[orderId];
    }
    db.orders[orderId] = orderDoc;
    saveDemoDb(db);
    return orderDoc;
  }

  const { db, fsMod } = await getFirebaseClients();
  const orderRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${sessionId}/orders/${orderId}`);
  const existing = await fsMod.getDoc(orderRef);
  if (existing.exists()) {
    return { id: existing.id, ...existing.data() };
  }

  const sessRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${sessionId}`);
  const sessSnap = await fsMod.getDoc(sessRef);
  if (!sessSnap.exists() || sessSnap.data().status !== 'open') {
    throw new Error('현재 테이블 이용 세션이 종료되었거나 유효하지 않습니다.');
  }

  const batch = fsMod.writeBatch(db);
  const now = fsMod.serverTimestamp();
  batch.update(sessRef, { revision: (sessSnap.data().revision || 0) + 1 });
  batch.set(orderRef, {
    deviceUid,
    tableId,
    createdAt: now,
    updatedAt: now,
    status: 'received',
    paymentStatus: 'unpaid',
    lineCount: validatedItems.length,
    totalAmount
  });

  for (const item of validatedItems) {
    const itemRef = fsMod.doc(
      db,
      `stores/${STORE_ID}/sessions/${sessionId}/orders/${orderId}/items/${item.itemId}`
    );
    batch.set(itemRef, { ...item, createdAt: now });
  }

  await batch.commit();
  return { id: orderId, sessionId, tableId, status: 'received', paymentStatus: 'unpaid', totalAmount, items: validatedItems };
}

/**
 * Subscribe to orders for a specific customer session (PRD F08).
 */
export function subscribeSessionOrders(sessionId, onChange) {
  if (!sessionId) {
    onChange([]);
    return () => {};
  }

  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => {
      const list = Object.values(db.orders)
        .filter((o) => o.sessionId === sessionId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      onChange(list);
    });
  }

  let unsub = () => {};
  getFirebaseClients().then(({ db, fsMod }) => {
    const q = fsMod.query(
      fsMod.collection(db, `stores/${STORE_ID}/sessions/${sessionId}/orders`),
      fsMod.orderBy('createdAt', 'desc')
    );
    unsub = fsMod.onSnapshot(q, async (snap) => {
      const orders = await Promise.all(
        snap.docs.map(async (d) => {
          const itemsSnap = await fsMod.getDocs(
            fsMod.collection(db, `stores/${STORE_ID}/sessions/${sessionId}/orders/${d.id}/items`)
          );
          const items = itemsSnap.docs.map((i) => ({ id: i.id, ...i.data() }));
          return { id: d.id, sessionId, ...d.data(), items };
        })
      );
      onChange(orders);
    });
  });
  return () => unsub();
}

/**
 * Subscribe to all orders in currently open sessions (Admin Dashboard F07).
 */
export function subscribeOpenOrdersAdmin(onChange) {
  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => {
      const openSessionIds = new Set(
        Object.values(db.sessions)
          .filter((s) => s.status === 'open')
          .map((s) => s.id)
      );
      const list = Object.values(db.orders)
        .filter((o) => openSessionIds.has(o.sessionId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      onChange(list);
    });
  }

  let unsubSessions = () => {};
  const orderUnsubs = new Map();
  const ordersBySession = new Map();

  const emitAll = () => {
    const merged = Array.from(ordersBySession.values())
      .flat()
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    onChange(merged);
  };

  getFirebaseClients().then(({ db, fsMod }) => {
    const sessQ = fsMod.query(
      fsMod.collection(db, `stores/${STORE_ID}/sessions`),
      fsMod.where('status', '==', 'open')
    );
    unsubSessions = fsMod.onSnapshot(sessQ, (sessSnap) => {
      const activeIds = new Set(sessSnap.docs.map((d) => d.id));
      for (const [sid, unsub] of orderUnsubs.entries()) {
        if (!activeIds.has(sid)) {
          unsub();
          orderUnsubs.delete(sid);
          ordersBySession.delete(sid);
        }
      }
      for (const sid of activeIds) {
        if (!orderUnsubs.has(sid)) {
          const ordQ = fsMod.collection(db, `stores/${STORE_ID}/sessions/${sid}/orders`);
          const unsubOrd = fsMod.onSnapshot(ordQ, async (ordSnap) => {
            const list = await Promise.all(
              ordSnap.docs.map(async (d) => {
                const itemsSnap = await fsMod.getDocs(
                  fsMod.collection(db, `stores/${STORE_ID}/sessions/${sid}/orders/${d.id}/items`)
                );
                return { id: d.id, sessionId: sid, ...d.data(), items: itemsSnap.docs.map((i) => i.data()) };
              })
            );
            ordersBySession.set(sid, list);
            emitAll();
          });
          orderUnsubs.set(sid, unsubOrd);
        }
      }
      emitAll();
    });
  });

  return () => {
    unsubSessions();
    for (const unsub of orderUnsubs.values()) unsub();
  };
}

/**
 * Transition order preparation status (PRD F07, T08).
 */
export async function transitionOrderStatus(sessionId, orderId, nextStatus, cancelReason = '') {
  if (nextStatus === 'cancelled' && !String(cancelReason).trim()) {
    throw new Error('주문 취소 시 취소 사유를 입력해 주세요.');
  }

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    const order = db.orders[orderId];
    if (!order) throw new Error('주문을 찾을 수 없습니다.');
    const allowed = ALLOWED_STATUS_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new Error(`"${order.status}" 상태에서 "${nextStatus}" 상태로 변경할 수 없습니다.`);
    }
    const nowIso = new Date().toISOString();
    order.status = nextStatus;
    order.updatedAt = nowIso;
    if (nextStatus === 'cancelled') {
      order.cancelledAt = nowIso;
      order.cancelReason = String(cancelReason).trim();
    }
    saveDemoDb(db);
    return order;
  }

  const { db, fsMod } = await getFirebaseClients();
  const orderRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${sessionId}/orders/${orderId}`);
  const snap = await fsMod.getDoc(orderRef);
  if (!snap.exists()) throw new Error('주문을 찾을 수 없습니다.');
  const current = snap.data().status;
  if (!(ALLOWED_STATUS_TRANSITIONS[current] || []).includes(nextStatus)) {
    throw new Error('허용되지 않은 상태 변경입니다.');
  }
  const patch = {
    status: nextStatus,
    updatedAt: fsMod.serverTimestamp()
  };
  if (nextStatus === 'cancelled') {
    patch.cancelledAt = fsMod.serverTimestamp();
    patch.cancelReason = String(cancelReason).trim();
  }
  await fsMod.updateDoc(orderRef, patch);
}

/**
 * Update payment status (unpaid -> paid, paid -> refunded) with audit record (PRD F09).
 */
export async function updatePaymentStatus(sessionId, orderId, nextPaymentStatus, reason = '', actorUid = 'admin') {
  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    const order = db.orders[orderId];
    if (!order) throw new Error('주문을 찾을 수 없습니다.');
    if (nextPaymentStatus === 'paid' && order.paymentStatus !== 'unpaid') {
      throw new Error('미결제 주문만 결제 완료 처리할 수 있습니다.');
    }
    if (nextPaymentStatus === 'refunded' && order.paymentStatus !== 'paid') {
      throw new Error('결제 완료된 주문만 환불 처리할 수 있습니다.');
    }
    const nowIso = new Date().toISOString();
    order.paymentStatus = nextPaymentStatus;
    order.updatedAt = nowIso;
    if (nextPaymentStatus === 'paid') order.paidAt = nowIso;
    if (nextPaymentStatus === 'refunded') order.refundedAt = nowIso;
    db.audit.push({
      id: `aud_${Date.now()}`,
      actorUid,
      action: `payment_${nextPaymentStatus}`,
      targetPath: `sessions/${sessionId}/orders/${orderId}`,
      reason: reason || (nextPaymentStatus === 'paid' ? '카운터 결제 확인' : '외부 환불 확인'),
      createdAt: nowIso
    });
    saveDemoDb(db);
    return order;
  }

  const { db, fsMod } = await getFirebaseClients();
  const orderRef = fsMod.doc(db, `stores/${STORE_ID}/sessions/${sessionId}/orders/${orderId}`);
  const patch = {
    paymentStatus: nextPaymentStatus,
    updatedAt: fsMod.serverTimestamp()
  };
  if (nextPaymentStatus === 'paid') patch.paidAt = fsMod.serverTimestamp();
  if (nextPaymentStatus === 'refunded') patch.refundedAt = fsMod.serverTimestamp();
  await fsMod.updateDoc(orderRef, patch);
}
