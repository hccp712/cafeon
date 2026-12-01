import {
  IS_DEMO_MODE,
  STORE_ID,
  getDemoDb,
  getFirebaseClients
} from '../config/firebase-config.js';
import { formatKSTDateTime, formatOptionsText, formatOrderStatus, formatPaymentStatus, toKSTDateKey } from '../utils/format.js';

/**
 * Fetch orders and compute KST-based sales & popular menu report (PRD F11, T12).
 * Net sales = grossPaidAmount - refundedAmount.
 */
export async function fetchSalesReport({ startDateKey, endDateKey }) {
  let allOrders = [];

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    allOrders = Object.values(db.orders);
  } else {
    const { db, fsMod } = await getFirebaseClients();
    const q = fsMod.query(
      fsMod.collectionGroup(db, 'orders'),
      fsMod.orderBy('createdAt', 'desc')
    );
    const snap = await fsMod.getDocs(q);
    allOrders = await Promise.all(
      snap.docs
        .filter((d) => d.ref.path.startsWith(`stores/${STORE_ID}/`))
        .map(async (d) => {
          const itemsSnap = await fsMod.getDocs(fsMod.collection(d.ref, 'items'));
          return { id: d.id, ...d.data(), items: itemsSnap.docs.map((i) => i.data()) };
        })
    );
  }

  const inRange = (dateVal) => {
    if (!dateVal) return false;
    const key = toKSTDateKey(dateVal);
    if (startDateKey && key < startDateKey) return false;
    if (endDateKey && key > endDateKey) return false;
    return true;
  };

  const filteredOrders = allOrders
    .filter((o) => inRange(o.createdAt))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  let grossPaid = 0;
  let refundedAmount = 0;
  let unpaidAmount = 0;
  const menuCounts = new Map();

  for (const order of allOrders) {
    const amount = Number(order.totalAmount) || 0;
    if ((order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') && inRange(order.paidAt || order.createdAt)) {
      grossPaid += amount;
    }
    if (order.paymentStatus === 'refunded' && inRange(order.refundedAt || order.updatedAt)) {
      refundedAmount += amount;
    }
    if (order.paymentStatus === 'unpaid' && order.status !== 'cancelled' && inRange(order.createdAt)) {
      unpaidAmount += amount;
    }
    if (order.status !== 'cancelled' && order.paymentStatus === 'paid' && inRange(order.paidAt || order.createdAt)) {
      for (const item of order.items || []) {
        const prev = menuCounts.get(item.nameSnapshot) || { name: item.nameSnapshot, qty: 0, revenue: 0 };
        prev.qty += Number(item.quantity) || 0;
        prev.revenue += Number(item.lineTotal) || 0;
        menuCounts.set(item.nameSnapshot, prev);
      }
    }
  }

  const topMenus = Array.from(menuCounts.values()).sort((a, b) => b.qty - a.qty);

  return {
    orders: filteredOrders,
    summary: {
      orderCount: filteredOrders.length,
      grossPaid,
      refundedAmount,
      netSales: grossPaid - refundedAmount,
      unpaidAmount
    },
    topMenus
  };
}

/**
 * Convert report orders to CSV headers and rows (PRD F12).
 */
export function buildReportCsvRows(orders) {
  const headers = ['주문ID', '테이블', '주문일시(KST)', '품목내역', '제조상태', '결제상태', '합계금액(원)', '취소사유'];
  const rows = orders.map((o) => {
    const itemSummary = (o.items || [])
      .map((i) => `${i.nameSnapshot}(${formatOptionsText(i.optionSnapshot)}) x${i.quantity}`)
      .join(' / ');
    return [
      o.id,
      o.tableNumber || o.tableId,
      formatKSTDateTime(o.createdAt),
      itemSummary,
      formatOrderStatus(o.status),
      formatPaymentStatus(o.paymentStatus),
      o.totalAmount || 0,
      o.cancelReason || ''
    ];
  });
  return { headers, rows };
}
