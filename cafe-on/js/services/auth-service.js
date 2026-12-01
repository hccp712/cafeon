import { IS_DEMO_MODE, STORE_ID, getFirebaseClients } from '../config/firebase-config.js';

const DEMO_ADMIN_SESSION_KEY = 'cafeon_demo_admin_user';
const DEMO_DEVICE_UID = 'demo_device_uid';

/**
 * Ensure anonymous auth for customer tablet and return device UID.
 */
export async function ensureDeviceAuth() {
  if (IS_DEMO_MODE) {
    return { uid: DEMO_DEVICE_UID, isAnonymous: true };
  }
  const { auth, authMod } = await getFirebaseClients();
  if (auth.currentUser) {
    return auth.currentUser;
  }
  const cred = await authMod.signInAnonymously(auth);
  return cred.user;
}

/**
 * Subscribe to admin authentication state + check admins/{uid} allowlist.
 */
export function subscribeAdminAuth(onChange) {
  if (IS_DEMO_MODE) {
    const check = () => {
      try {
        const raw = sessionStorage.getItem(DEMO_ADMIN_SESSION_KEY);
        onChange(raw ? JSON.parse(raw) : null);
      } catch {
        onChange(null);
      }
    };
    check();
    window.addEventListener('cafeon-demo-auth', check);
    return () => window.removeEventListener('cafeon-demo-auth', check);
  }

  let unsubAuth = () => {};
  getFirebaseClients().then(({ auth, db, authMod, fsMod }) => {
    unsubAuth = authMod.onAuthStateChanged(auth, async (user) => {
      if (!user || user.isAnonymous) {
        onChange(null);
        return;
      }
      try {
        const adminRef = fsMod.doc(db, `stores/${STORE_ID}/admins/${user.uid}`);
        const snap = await fsMod.getDoc(adminRef);
        if (snap.exists() && snap.data().active === true) {
          onChange({ uid: user.uid, email: user.email, displayName: user.displayName || user.email, isAdmin: true });
        } else {
          onChange({ uid: user.uid, email: user.email, isAdmin: false, unauthorized: true });
        }
      } catch {
        onChange({ uid: user.uid, email: user.email, isAdmin: false, unauthorized: true });
      }
    });
  });
  return () => unsubAuth();
}

export async function loginAdminWithEmail(email, password) {
  if (IS_DEMO_MODE) {
    if (!email || !password) throw new Error('이메일과 비밀번호를 입력해 주세요.');
    const user = { uid: 'demo_admin_uid', email, displayName: '데모 관리자', isAdmin: true };
    sessionStorage.setItem(DEMO_ADMIN_SESSION_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('cafeon-demo-auth'));
    return user;
  }
  const { auth, authMod } = await getFirebaseClients();
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function loginAdminWithGoogle() {
  if (IS_DEMO_MODE) {
    const user = { uid: 'demo_admin_uid', email: 'admin@cafeon.demo', displayName: 'Google 데모 관리자', isAdmin: true };
    sessionStorage.setItem(DEMO_ADMIN_SESSION_KEY, JSON.stringify(user));
    window.dispatchEvent(new Event('cafeon-demo-auth'));
    return user;
  }
  const { auth, authMod } = await getFirebaseClients();
  const provider = new authMod.GoogleAuthProvider();
  const cred = await authMod.signInWithPopup(auth, provider);
  return cred.user;
}

export async function logoutAdmin() {
  if (IS_DEMO_MODE) {
    sessionStorage.removeItem(DEMO_ADMIN_SESSION_KEY);
    window.dispatchEvent(new Event('cafeon-demo-auth'));
    return;
  }
  const { auth, authMod } = await getFirebaseClients();
  await authMod.signOut(auth);
}
