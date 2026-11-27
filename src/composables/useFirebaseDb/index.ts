import { FirebaseApp, initializeApp, getApps, FirebaseOptions } from "firebase/app";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, sendPasswordResetEmail, sendEmailVerification,
  User,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { computed, ref, Ref, shallowRef, onMounted, watch, getCurrentInstance, getCurrentScope, onScopeDispose } from "vue";

export const firebaseAppList = ref<string[]>([]);

function syncFirebaseAppList() {
  firebaseAppList.value = getApps().reduce((acc: string[], app) => {
    const projectId = app.options.projectId
    if (projectId && !acc.includes(projectId)) {
      acc.push(projectId)
    }
    return acc
  }, [])
}

// Popup sign-in errors where a full-page redirect still works
const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/cancelled-popup-request',
])

export function useFirebaseDb(projectId?: string) {
  const app: Ref<FirebaseApp | null> = shallowRef(null);
  const auth = computed(() => app.value ? getAuth(app.value) : null);
  const db = computed(() => app.value ? getFirestore(app.value) : null);

  // Set by onAuthStateChanged; `authReady` turns true once Firebase has reported
  // the signed-in state for the current app, so the UI needn't guess before then
  const user = shallowRef<User | null>(null)
  const authReady = ref(false)

  const userEmail = computed(() => user.value?.email ?? null);
  const isAuthenticated = computed(() => !!user.value);
  const isEmailVerified = computed(() => !!user.value?.emailVerified);
  const currentId = computed(() => app.value ? app.value.options.projectId : null);
  const isSet = computed(() => !!app.value && !!db.value);

  function setConfig(newConfig: FirebaseOptions) {
    if (!newConfig.projectId) return
    const existingApp = getApps().find(a => a.name === newConfig.projectId);
    app.value = existingApp ?? initializeApp(newConfig, newConfig.projectId);
    syncFirebaseAppList();
  }

  /**
   * Use an app that's already initialised. With a project id, only that app is
   * used; without one, the first app.
   */
  function useExisting(id?: string) {
    const existingApps = getApps()
    if (!existingApps.length) return
    const found = id ? existingApps.find(a => a.name === id) : existingApps[0];
    if (found) app.value = found;
  }

  /** Pick up an app if none is set yet (the requested project only, when given) */
  function attachIfUnset() {
    if (!app.value) useExisting(projectId)
  }

  attachIfUnset()
  syncFirebaseAppList()
  // an app configured later (e.g. by a store's setConfig) is picked up when it appears
  watch(firebaseAppList, attachIfUnset)
  if (getCurrentInstance()) onMounted(attachIfUnset)

  // One auth listener for the current app; replaced when the app changes
  let unsubscribeAuth: (() => void) | null = null
  watch(auth, (newAuth) => {
    unsubscribeAuth?.()
    unsubscribeAuth = null
    authReady.value = false
    user.value = newAuth?.currentUser ?? null
    if (!newAuth) return
    unsubscribeAuth = onAuthStateChanged(newAuth, (u) => {
      user.value = u
      authReady.value = true
    })
  }, { immediate: true })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      unsubscribeAuth?.()
      unsubscribeAuth = null
    })
  }

  /** Re-read the user after changes onAuthStateChanged doesn't report (e.g. email verified) */
  async function refreshUser() {
    await auth.value?.currentUser?.reload()
    user.value = auth.value?.currentUser ?? null
  }

  async function login(email: string, password: string) {
    if (!auth.value) return
    const userCred = await signInWithEmailAndPassword(auth.value, email, password);
    return userCred.user;
  }

  async function signup(email: string, password: string) {
    if (!auth.value) return
    const userCred = await createUserWithEmailAndPassword(auth.value, email, password);
    return userCred.user;
  }

  async function logout() {
    if (!auth.value) return
    await signOut(auth.value);
  }

  /**
   * Sign in with Google in a popup. If the popup is blocked or unsupported (common
   * on mobile), falls back to a full-page redirect; after it the page reloads and
   * the user is picked up automatically. Pass `{ redirect: true }` to always redirect.
   */
  async function loginWithGoogle(opts: { redirect?: boolean } = {}) {
    if (!auth.value) return
    const provider = new GoogleAuthProvider();
    if (opts.redirect) return signInWithRedirect(auth.value, provider)
    try {
      const userCred = await signInWithPopup(auth.value, provider);
      return userCred.user;
    } catch (err) {
      if (POPUP_FALLBACK_CODES.has((err as { code?: string }).code ?? '')) {
        return signInWithRedirect(auth.value, provider)
      }
      throw err;
    }
  }

  /** Email a password-reset link */
  async function resetPassword(email: string) {
    if (!auth.value) return
    await sendPasswordResetEmail(auth.value, email)
  }

  /** Email the signed-in user a verification link */
  async function sendVerificationEmail() {
    const current = auth.value?.currentUser
    if (!current) throw new Error('No signed-in user to verify')
    await sendEmailVerification(current)
  }

  function getList() {
    return firebaseAppList.value;
  }

  return {
    app,
    auth,
    user,
    userEmail,
    authReady,
    isSet,
    isAuthenticated,
    isEmailVerified,
    db,
    currentId,
    useExisting,
    setConfig,
    login,
    signup,
    logout,
    loginWithGoogle,
    resetPassword,
    sendVerificationEmail,
    refreshUser,
    getList
  }
}
