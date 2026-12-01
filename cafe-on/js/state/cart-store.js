import { MAX_ORDER_LINES, MAX_QTY_PER_LINE, validateMenuOptions } from '../utils/validators.js';

/**
 * Session-scoped Cart Store backed by localStorage (PRD F04, F05, B4).
 * Cart total is strictly calculated from integer unitPrice * quantity.
 */
export class CartStore {
  constructor() {
    this.sessionId = null;
    this.items = [];
    this.listeners = new Set();
  }

  _storageKey(sessionId) {
    return `cafeon_cart_${sessionId}`;
  }

  setSession(sessionId) {
    if (this.sessionId === sessionId) return;
    this.sessionId = sessionId || null;
    this.items = [];
    if (this.sessionId) {
      try {
        const raw = localStorage.getItem(this._storageKey(this.sessionId));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) this.items = parsed;
        }
      } catch {
        this.items = [];
      }
    }
    this._notify();
  }

  clearSessionStorage(sessionId) {
    if (!sessionId) return;
    try {
      localStorage.removeItem(this._storageKey(sessionId));
    } catch {
      // Ignore storage errors
    }
    if (this.sessionId === sessionId) {
      this.items = [];
      this._notify();
    }
  }

  _save() {
    if (!this.sessionId) return;
    try {
      localStorage.setItem(this._storageKey(this.sessionId), JSON.stringify(this.items));
    } catch {
      // Ignore storage errors
    }
    this._notify();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  _notify() {
    const state = this.getState();
    for (const fn of this.listeners) fn(state);
  }

  _optionSignature(optionSnapshot) {
    const keys = Object.keys(optionSnapshot || {}).sort();
    return keys.map((k) => `${k}:${optionSnapshot[k]?.choiceId || ''}`).join('|');
  }

  /**
   * Add a menu item with selected options and quantity.
   * Enforces max 5 distinct lines per order (PRD B3).
   */
  addItem(menu, optionSnapshot, quantity) {
    if (!menu || !menu.active || menu.soldOut) {
      return { ok: false, error: '품절되었거나 판매 중지된 메뉴입니다.' };
    }
    const qty = Math.round(Number(quantity));
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_LINE) {
      return { ok: false, error: `수량은 1~${MAX_QTY_PER_LINE}개까지 가능합니다.` };
    }
    const optCheck = validateMenuOptions(menu.optionGroups || [], optionSnapshot);
    if (!optCheck.valid) {
      return { ok: false, error: optCheck.error };
    }

    const unitPrice = Math.round(Number(menu.basePrice)) + optCheck.optionExtra;
    const sig = this._optionSignature(optionSnapshot);
    const existing = this.items.find(
      (i) => i.menuId === menu.id && i.menuVersion === menu.version && i.optionSig === sig
    );

    if (existing) {
      const nextQty = existing.quantity + qty;
      if (nextQty > MAX_QTY_PER_LINE) {
        return { ok: false, error: `한 품목은 최대 ${MAX_QTY_PER_LINE}개까지 담을 수 있습니다.` };
      }
      existing.quantity = nextQty;
      existing.lineTotal = existing.unitPrice * nextQty;
      this._save();
      return { ok: true };
    }

    if (this.items.length >= MAX_ORDER_LINES) {
      return {
        ok: false,
        error: `한 번의 주문에는 최대 ${MAX_ORDER_LINES}개 품목까지 담을 수 있습니다. 먼저 주문한 뒤 추가 주문을 이용해 주세요.`
      };
    }

    this.items.push({
      lineId: `line_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      menuId: menu.id,
      menuVersion: menu.version || 1,
      nameSnapshot: menu.name,
      basePrice: Math.round(Number(menu.basePrice)),
      optionSnapshot: structuredClone(optionSnapshot || {}),
      optionExtra: optCheck.optionExtra,
      optionSig: sig,
      unitPrice,
      quantity: qty,
      lineTotal: unitPrice * qty
    });
    this._save();
    return { ok: true };
  }

  updateQuantity(lineId, delta) {
    const item = this.items.find((i) => i.lineId === lineId);
    if (!item) return;
    const next = item.quantity + delta;
    if (next <= 0) {
      this.removeItem(lineId);
      return;
    }
    if (next > MAX_QTY_PER_LINE) return;
    item.quantity = next;
    item.lineTotal = item.unitPrice * next;
    this._save();
  }

  removeItem(lineId) {
    this.items = this.items.filter((i) => i.lineId !== lineId);
    this._save();
  }

  clear() {
    this.items = [];
    this._save();
  }

  getState() {
    const totalCount = this.items.reduce((sum, i) => sum + i.quantity, 0);
    const totalAmount = this.items.reduce((sum, i) => sum + i.lineTotal, 0);
    return {
      sessionId: this.sessionId,
      items: this.items.map((i) => ({ ...i })),
      lineCount: this.items.length,
      totalCount,
      totalAmount
    };
  }
}
