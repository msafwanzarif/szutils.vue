import { describe, it, expect, vi, beforeEach } from 'vitest'
import { effectScope, nextTick } from 'vue'

// --- firebase/app mock: a list of initialised apps ---
const apps: any[] = []
vi.mock('firebase/app', () => ({
  getApps: () => apps,
  initializeApp: (options: any, name: string) => {
    const app = { name, options }
    apps.push(app)
    return app
  },
}))

// --- firebase/auth mock ---
const authListeners: { cb: (u: any) => void; active: boolean }[] = []
const signInWithPopup = vi.fn()
const signInWithRedirect = vi.fn(() => Promise.resolve())
vi.mock('firebase/auth', () => ({
  getAuth: (app: any) => (app.__auth ??= { app, currentUser: null }),
  onAuthStateChanged: (_auth: any, cb: (u: any) => void) => {
    const l = { cb, active: true }
    authListeners.push(l)
    return () => { l.active = false }
  },
  signInWithEmailAndPassword: vi.fn(async () => ({ user: { uid: 'u1', email: 'a@b.c' } })),
  createUserWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  GoogleAuthProvider: class {},
  signInWithPopup: (...a: any[]) => signInWithPopup(...a),
  signInWithRedirect: (...a: any[]) => signInWithRedirect(...a),
  sendPasswordResetEmail: vi.fn(async () => {}),
  sendEmailVerification: vi.fn(async () => {}),
}))

vi.mock('firebase/firestore', () => ({
  getFirestore: (app: any) => ({ app }),
}))

const { useFirebaseDb, firebaseAppList } = await import('../src/composables/useFirebaseDb')

beforeEach(() => {
  apps.length = 0
  authListeners.length = 0
  firebaseAppList.value = []
  signInWithPopup.mockReset()
  signInWithRedirect.mockClear()
})

const activeAuthListeners = () => authListeners.filter(l => l.active)

describe('useFirebaseDb', () => {
  it('picks up the requested project once it is configured elsewhere', async () => {
    const scope = effectScope()
    const wanted = scope.run(() => useFirebaseDb('proj-b'))!
    expect(wanted.isSet.value).toBe(false)

    const store = scope.run(() => useFirebaseDb())!
    store.setConfig({ projectId: 'proj-a' })
    await nextTick()
    // proj-a appeared, but this instance asked for proj-b
    expect(wanted.app.value).toBeNull()

    store.setConfig({ projectId: 'proj-b' })
    await nextTick()
    expect(wanted.currentId.value).toBe('proj-b')
    scope.stop()
  })

  it('authReady turns true when Firebase reports the user', async () => {
    const scope = effectScope()
    const fb = scope.run(() => useFirebaseDb())!
    fb.setConfig({ projectId: 'p' })
    await nextTick()
    expect(fb.authReady.value).toBe(false)
    expect(fb.isAuthenticated.value).toBe(false)

    activeAuthListeners()[0].cb({ uid: 'u1', email: 'a@b.c', emailVerified: true })
    expect(fb.authReady.value).toBe(true)
    expect(fb.isAuthenticated.value).toBe(true)
    expect(fb.userEmail.value).toBe('a@b.c')
    expect(fb.isEmailVerified.value).toBe(true)
    scope.stop()
  })

  it('removes its auth listener when the scope is disposed', async () => {
    const scope = effectScope()
    const fb = scope.run(() => useFirebaseDb())!
    fb.setConfig({ projectId: 'p2' })
    await nextTick()
    expect(activeAuthListeners()).toHaveLength(1)
    scope.stop()
    expect(activeAuthListeners()).toHaveLength(0)
  })

  it('does not log the user to the console on login', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const scope = effectScope()
    const fb = scope.run(() => useFirebaseDb())!
    fb.setConfig({ projectId: 'p3' })
    await fb.login('a@b.c', 'pw')
    expect(log).not.toHaveBeenCalled()
    log.mockRestore()
    scope.stop()
  })

  it('falls back to redirect when the Google popup is blocked', async () => {
    const scope = effectScope()
    const fb = scope.run(() => useFirebaseDb())!
    fb.setConfig({ projectId: 'p4' })
    signInWithPopup.mockRejectedValueOnce(Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' }))
    await fb.loginWithGoogle()
    expect(signInWithRedirect).toHaveBeenCalledTimes(1)

    signInWithPopup.mockRejectedValueOnce(Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }))
    await expect(fb.loginWithGoogle()).rejects.toThrow('closed')
    expect(signInWithRedirect).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
