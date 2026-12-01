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
import { validatePrice } from '../utils/validators.js';

export const DEFAULT_MENU_IMAGE = './assets/images/default-menu.svg';

/**
 * Resize and compress an uploaded image File on canvas (target <= 40 KiB, max 80 KiB).
 * @param {File} file
 * @returns {Promise<{mimeType: string, dataBase64: string, byteSize: number}>}
 */
export async function compressImageFile(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('JPEG, PNG, WebP 형식의 이미지 파일만 업로드할 수 있습니다.');
  }
  const bitmap = await createImageBitmap(file);
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.78;
  let mimeType = 'image/webp';
  let dataUrl = canvas.toDataURL(mimeType, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  while (dataUrl.length * 0.75 > 40 * 1024 && quality > 0.32) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL(mimeType, quality);
  }

  const byteSize = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
  if (byteSize > 80 * 1024) {
    throw new Error('이미지가 너무 큽니다. 더 작은 이미지를 선택해 주세요 (최대 80KiB).');
  }
  return { mimeType, dataBase64: dataUrl, byteSize };
}

/**
 * Subscribe to categories, menus, and image cache.
 */
export function subscribeCatalog(onChange, { includeInactive = false } = {}) {
  if (IS_DEMO_MODE) {
    return subscribeDemoDb((db) => {
      const categories = Object.values(db.categories)
        .filter((c) => includeInactive || c.active)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const menus = Object.values(db.menus)
        .filter((m) => includeInactive || m.active)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onChange({ categories, menus, images: db.images || {} });
    });
  }

  let categories = [];
  let menus = [];
  const images = {};
  let unsubCat = () => {};
  let unsubMenu = () => {};
  let unsubImg = () => {};

  const emit = () => {
    const filteredCats = categories
      .filter((c) => includeInactive || c.active)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const filteredMenus = menus
      .filter((m) => includeInactive || m.active)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    onChange({ categories: filteredCats, menus: filteredMenus, images: { ...images } });
  };

  getFirebaseClients().then(({ db, fsMod }) => {
    unsubCat = fsMod.onSnapshot(fsMod.collection(db, `stores/${STORE_ID}/categories`), (snap) => {
      categories = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      emit();
    });
    unsubMenu = fsMod.onSnapshot(fsMod.collection(db, `stores/${STORE_ID}/menus`), (snap) => {
      menus = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      emit();
    });
    unsubImg = fsMod.onSnapshot(fsMod.collection(db, `stores/${STORE_ID}/images`), (snap) => {
      for (const d of snap.docs) images[d.id] = d.data();
      emit();
    });
  });

  return () => {
    unsubCat();
    unsubMenu();
    unsubImg();
  };
}

export function resolveMenuImageSrc(menu, imagesMap = {}) {
  if (menu?.imageId && imagesMap[menu.imageId]?.dataBase64) {
    return imagesMap[menu.imageId].dataBase64;
  }
  return DEFAULT_MENU_IMAGE;
}

/**
 * Save (create or update) a menu item (Admin only). Increments `version` on update.
 */
export async function saveMenu(menuInput, imageFile = null) {
  const name = String(menuInput.name ?? '').trim();
  if (!name) throw new Error('메뉴명을 입력해 주세요.');
  const priceCheck = validatePrice(menuInput.basePrice);
  if (!priceCheck.valid) throw new Error(priceCheck.error);
  if (!menuInput.categoryId) throw new Error('카테고리를 선택해 주세요.');

  let imageId = menuInput.imageId || null;
  let uploadedImage = null;
  if (imageFile) {
    uploadedImage = await compressImageFile(imageFile);
    imageId = `img_${Date.now()}`;
  }

  const isNew = !menuInput.id;
  const menuId = menuInput.id || `menu_${Date.now()}`;

  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    if (uploadedImage) {
      if (IS_DRIVE_MODE) {
        const res = await callDriveBridge('uploadImage', {
          dataBase64: uploadedImage.dataBase64,
          fileName: `menu_${menuId}_${Date.now()}`
        });
        db.images[imageId] = {
          mimeType: uploadedImage.mimeType,
          dataBase64: res.url,
          driveFileId: res.fileId,
          byteSize: uploadedImage.byteSize,
          updatedAt: new Date().toISOString()
        };
      } else {
        db.images[imageId] = { ...uploadedImage, updatedAt: new Date().toISOString() };
      }
    }
    const prev = db.menus[menuId];
    const nextVersion = isNew ? 1 : (prev?.version || 1) + 1;
    db.menus[menuId] = {
      id: menuId,
      categoryId: menuInput.categoryId,
      name,
      description: String(menuInput.description ?? '').trim(),
      basePrice: priceCheck.value,
      imageId,
      active: menuInput.active !== false,
      soldOut: Boolean(menuInput.soldOut),
      optionGroups: Array.isArray(menuInput.optionGroups) ? menuInput.optionGroups : prev?.optionGroups || [],
      version: nextVersion,
      sortOrder: Number(menuInput.sortOrder) || prev?.sortOrder || Object.keys(db.menus).length + 1
    };
    saveDemoDb(db);
    return db.menus[menuId];
  }

  const { db, fsMod } = await getFirebaseClients();
  if (uploadedImage) {
    await fsMod.setDoc(fsMod.doc(db, `stores/${STORE_ID}/images/${imageId}`), {
      ...uploadedImage,
      updatedAt: fsMod.serverTimestamp()
    });
  }
  const menuRef = fsMod.doc(db, `stores/${STORE_ID}/menus/${menuId}`);
  const prevSnap = isNew ? null : await fsMod.getDoc(menuRef);
  const prevData = prevSnap?.exists() ? prevSnap.data() : null;
  const payload = {
    categoryId: menuInput.categoryId,
    name,
    description: String(menuInput.description ?? '').trim(),
    basePrice: priceCheck.value,
    imageId,
    active: menuInput.active !== false,
    soldOut: Boolean(menuInput.soldOut),
    optionGroups: Array.isArray(menuInput.optionGroups) ? menuInput.optionGroups : prevData?.optionGroups || [],
    version: isNew ? 1 : (prevData?.version || 1) + 1,
    sortOrder: Number(menuInput.sortOrder) || prevData?.sortOrder || 99
  };
  await fsMod.setDoc(menuRef, payload, { merge: true });
  return { id: menuId, ...payload };
}

export async function toggleMenuSoldOut(menuId, soldOut) {
  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    if (!db.menus[menuId]) throw new Error('메뉴를 찾을 수 없습니다.');
    db.menus[menuId].soldOut = Boolean(soldOut);
    saveDemoDb(db);
    return;
  }
  const { db, fsMod } = await getFirebaseClients();
  await fsMod.updateDoc(fsMod.doc(db, `stores/${STORE_ID}/menus/${menuId}`), { soldOut: Boolean(soldOut) });
}

export async function setMenuActive(menuId, active) {
  if (IS_DEMO_MODE) {
    const db = getDemoDb();
    if (!db.menus[menuId]) throw new Error('메뉴를 찾을 수 없습니다.');
    db.menus[menuId].active = Boolean(active);
    saveDemoDb(db);
    return;
  }
  const { db, fsMod } = await getFirebaseClients();
  await fsMod.updateDoc(fsMod.doc(db, `stores/${STORE_ID}/menus/${menuId}`), { active: Boolean(active) });
}
