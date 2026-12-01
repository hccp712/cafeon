import {
  IS_DEMO_MODE,
  STORE_ID,
  getDemoDb,
  saveDemoDb,
  subscribeDemoDb,
  getFirebaseClients
} from '../config/firebase-config.js';
import { isValidHHmm } from '../utils/validators.js';

/**
 * Subscribe to store settings (`stores/{storeId}/settings/main`).
 */
export function subscribeSettings(onChange) {
  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => onChange({ ...db.settings }));
  }

  let unsub = () => {};
  getFirebaseClients().then(({ db, fsMod }) => {
    const ref = fsMod.doc(db, `stores/${STORE_ID}/settings/main`);
    unsub = fsMod.onSnapshot(ref, (snap) => {
      if (snap.exists()) onChange(snap.data());
    });
  });
  return () => unsub();
}

/**
 * Save store settings (Admin only).
 */
export async function saveSettings(patch) {
  const name = String(patch.name ?? '').trim();
  if (!name) throw new Error('매장명을 입력해 주세요.');
  if (!isValidHHmm(patch.openingTime) || !isValidHHmm(patch.closingTime)) {
    throw new Error('영업시간은 HH:mm 형식으로 입력해 주세요.');
  }

  const next = {
    name,
    openingTime: patch.openingTime.trim(),
    closingTime: patch.closingTime.trim(),
    orderEnabled: Boolean(patch.orderEnabled),
    soundEnabled: Boolean(patch.soundEnabled),
    timezone: 'Asia/Seoul',
    ...(patch.logoImageId !== undefined ? { logoImageId: patch.logoImageId } : {})
  };

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    db.settings = { ...db.settings, ...next };
    saveDemoDb(db);
    return db.settings;
  }

  const { db, fsMod } = await getFirebaseClients();
  const ref = fsMod.doc(db, `stores/${STORE_ID}/settings/main`);
  await fsMod.setDoc(ref, next, { merge: true });
  return next;
}
