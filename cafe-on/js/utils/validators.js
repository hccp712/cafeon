/**
 * Input and business rule validators (PRD Section 4, 5, B2, B3).
 */

export const MAX_QTY_PER_LINE = 20;
export const MAX_ORDER_LINES = 5;

/**
 * Validate non-negative integer KRW price.
 * @param {any} value
 * @returns {{valid: boolean, value: number, error?: string}}
 */
export function validatePrice(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    return { valid: false, value: 0, error: '가격은 0원 이상의 정수여야 합니다.' };
  }
  return { valid: true, value: num };
}

/**
 * Validate item quantity (1~20).
 * @param {any} value
 * @returns {{valid: boolean, value: number, error?: string}}
 */
export function validateQuantity(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > MAX_QTY_PER_LINE) {
    return { valid: false, value: 1, error: `수량은 1~${MAX_QTY_PER_LINE}개 사이여야 합니다.` };
  }
  return { valid: true, value: num };
}

/**
 * Validate menu option selections against menu's optionGroups.
 * @param {Array} optionGroups
 * @param {Record<string, {choiceId: string, choiceName: string, extraPrice: number}>} selectedMap
 * @returns {{valid: boolean, optionExtra: number, error?: string}}
 */
export function validateMenuOptions(optionGroups = [], selectedMap = {}) {
  let optionExtra = 0;
  for (const group of optionGroups) {
    const picked = selectedMap[group.id];
    if (group.required && (!picked || !picked.choiceId)) {
      return { valid: false, optionExtra: 0, error: `필수 옵션(${group.name})을 선택해 주세요.` };
    }
    if (picked && picked.choiceId) {
      const choice = (group.choices || []).find((c) => c.id === picked.choiceId);
      if (!choice) {
        return { valid: false, optionExtra: 0, error: `허용되지 않은 옵션(${group.name})입니다.` };
      }
      optionExtra += Math.max(0, Math.round(Number(choice.extraPrice) || 0));
    }
  }
  return { valid: true, optionExtra };
}

/**
 * Validate table number uniqueness and format.
 * @param {string} numberStr
 * @param {Array<{id: string, number: string, active: boolean}>} existingTables
 * @param {string|null} editingTableId
 * @returns {{valid: boolean, normalized: string, error?: string}}
 */
export function validateTableNumber(numberStr, existingTables = [], editingTableId = null) {
  const normalized = String(numberStr ?? '').trim();
  if (!normalized || normalized.length > 12) {
    return { valid: false, normalized: '', error: '테이블 번호를 1~12자로 입력해 주세요.' };
  }
  const dup = existingTables.find(
    (t) => t.number === normalized && t.id !== editingTableId
  );
  if (dup) {
    return { valid: false, normalized, error: `테이블 번호 "${normalized}"이(가) 이미 존재합니다.` };
  }
  return { valid: true, normalized };
}

/**
 * Validate HH:mm time string.
 * @param {string} hhmm
 * @returns {boolean}
 */
export function isValidHHmm(hhmm) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(hhmm ?? '').trim());
}

/**
 * Validate business hours and check if current KST time is within opening/closing hours.
 * @param {string} openingTime
 * @param {string} closingTime
 * @param {Date} now
 * @returns {{valid: boolean, isOpen: boolean, error?: string}}
 */
export function checkBusinessHours(openingTime, closingTime, now = new Date()) {
  if (!isValidHHmm(openingTime) || !isValidHHmm(closingTime)) {
    return { valid: false, isOpen: false, error: '영업시간 형식이 올바르지 않습니다 (HH:mm).' };
  }
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const currentHHmm = `${map.hour}:${map.minute}`;

  let isOpen;
  if (openingTime <= closingTime) {
    isOpen = currentHHmm >= openingTime && currentHHmm <= closingTime;
  } else {
    // Overnight hours (e.g. 18:00 ~ 02:00)
    isOpen = currentHHmm >= openingTime || currentHHmm <= closingTime;
  }
  return { valid: true, isOpen };
}
