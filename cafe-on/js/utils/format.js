/**
 * Formatting helpers for KRW currency, KST dates/times, and status labels.
 */

const KST_TZ = 'Asia/Seoul';

/**
 * Format integer amount as Korean Won (e.g., 4500 -> "4,500원").
 * @param {number} amount
 * @returns {string}
 */
export function formatKRW(amount) {
  const num = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return `${num.toLocaleString('ko-KR')}원`;
}

/**
 * Convert Firestore Timestamp, Date, number, or ISO string to Date.
 * @param {any} value
 * @returns {Date|null}
 */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format date/time in KST (YYYY-MM-DD HH:mm).
 * @param {any} value
 * @returns {string}
 */
export function formatKSTDateTime(value) {
  const d = toDate(value);
  if (!d) return '-';
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: KST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
}

/**
 * Format time in KST (HH:mm).
 * @param {any} value
 * @returns {string}
 */
export function formatKSTTime(value) {
  const d = toDate(value);
  if (!d) return '-';
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: KST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(d);
}

/**
 * Get KST YYYY-MM-DD key for a date.
 * @param {any} value
 * @returns {string}
 */
export function toKSTDateKey(value = new Date()) {
  const d = toDate(value) || new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: KST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

const ORDER_STATUS_LABELS = {
  received: '주문 접수',
  preparing: '제조 중',
  ready: '제조 완료',
  cancelled: '주문 취소'
};

const PAYMENT_STATUS_LABELS = {
  unpaid: '미결제',
  paid: '결제 완료',
  refunded: '환불 완료'
};

export function formatOrderStatus(status) {
  return ORDER_STATUS_LABELS[status] || status || '-';
}

export function formatPaymentStatus(status) {
  return PAYMENT_STATUS_LABELS[status] || status || '-';
}

/**
 * Summarize selected option snapshot into readable text.
 * @param {Record<string, {groupName?: string, choiceName: string, extraPrice?: number}>} optionSnapshot
 * @returns {string}
 */
export function formatOptionsText(optionSnapshot) {
  if (!optionSnapshot || typeof optionSnapshot !== 'object') return '기본';
  const entries = Object.values(optionSnapshot).filter((v) => v && v.choiceName);
  if (entries.length === 0) return '기본';
  return entries
    .map((opt) => (opt.extraPrice > 0 ? `${opt.choiceName}(+${formatKRW(opt.extraPrice)})` : opt.choiceName))
    .join(', ');
}
