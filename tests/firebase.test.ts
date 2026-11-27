import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

// --- Firestore mock: counts listeners and lets tests push snapshots/errors ---
type Listener = { path: string; next: (snap: any) => void; error: (err: any) => void; unsubscribed: boolean }
const listeners: Listener[] = []
const setDoc = vi.fn((..._args: any[]) => Promise.resolve())
const updateDoc = vi.fn((..._args: any[]) => Promise.resolve())
const deleteDoc = vi.fn((..._args: any[]) => Promise.resolve())
const calls: string[] = []

vi.mock('firebase/firestore', () => ({
  doc: (_db: any, path: string, ...segments: string[]) => {
    const full = [path, ...segments].join('/')
    return { path: full, firestore: { app: { name: 'test' } } }
  },
  refEqual: (a: any, b: any) => a.path === b.path,
  getDoc: vi.fn(),
  setDoc: (...args: any[]) => { calls.push('set'); return setDoc(...args) },
  updateDoc: (...args: any[]) => { calls.push('update'); return updateDoc(...args) },
  deleteDoc: (...args: any[]) => { calls.push('delete'); return deleteDoc(...args) },
  onSnapshot: (ref: any, next: any, error: any) => {
    const l: Listener = { path: ref.path, next, error, unsubscribed: false }
    listeners.push(l)
    return () => { l.unsubscribed = true }
  },
}))

const fakeUser = ref<any>(null)
vi.mock('../src/composables/useFirebaseDb', () => ({
  useFirebaseDb: () => ({
    db: ref({}),
    user: fakeUser,
    isSet: ref(true),
    useExisting: vi.fn(),
  }),
}))

const { acquireDocListener, __docRegistrySize } = await import('../src/composables/useFirebaseDocListener')
const { useFirebaseDoc } = await import('../src/composables/useFirebaseDoc')

const snap = (data: any) => ({ exists: () => data !== null, data: () => data })
const live = (path: string) => listeners.filter(l => l.path === path && !l.unsubscribed)

beforeEach(() => {
  listeners.length = 0
  calls.length = 0
  setDoc.mockReset()
  setDoc.mockImplementation(() => Promise.resolve())
  updateDoc.mockClear()
  deleteDoc.mockClear()
  fakeUser.value = null
})
afterEach(() => vi.useRealTimers())

describe('acquireDocListener (bugs #3, #4)', () => {
  it('shares one listener and stops it when the last user releases', () => {
    const ref1 = { path: 'a/1', firestore: { app: { name: 'test' } } } as any
    const h1 = acquireDocListener(ref1)
    const h2 = acquireDocListener(ref1)
    expect(live('a/1')).toHaveLength(1)

    h1.release()
    h1.release() // idempotent
    expect(live('a/1')).toHaveLength(1)

    h2.release()
    expect(live('a/1')).toHaveLength(0)
    expect(__docRegistrySize()).toBe(0)
  })

  it('drops a listener that errored so the next acquire starts fresh', () => {
    const ref1 = { path: 'a/2', firestore: { app: { name: 'test' } } } as any
    const error = ref<string | null>(null)
    const h1 = acquireDocListener(ref1, undefined, error)
    listeners[0].error(new Error('permission-denied'))
    expect(error.value).toBe('permission-denied')
    expect(__docRegistrySize()).toBe(0)

    const h2 = acquireDocListener(ref1)
    expect(listeners).toHaveLength(2)
    listeners[1].next(snap({ ok: true }))
    expect(h2.data.value).toEqual({ ok: true })
    h1.release()
    h2.release()
  })
})

describe('useFirebaseDoc', () => {
  it('releases the old listener on changeDoc and on scope dispose (bug #3)', async () => {
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({}, 'docs/one'))!
    expect(live('docs/one')).toHaveLength(1)

    d.changeDoc('docs/two')
    await nextTick()
    expect(live('docs/one')).toHaveLength(0)
    expect(live('docs/two')).toHaveLength(1)

    scope.stop()
    expect(live('docs/two')).toHaveLength(0)
  })

  it('restarts a refused listener when the user logs in (bug #4)', async () => {
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({}, 'private/doc'))!
    live('private/doc')[0].error(new Error('permission-denied'))
    expect(d.data.value).toBeNull()

    fakeUser.value = { uid: 'u1' }
    await nextTick()
    const fresh = live('private/doc')
    expect(fresh).toHaveLength(1)
    fresh[0].next(snap({ secret: 1 }))
    expect(d.data.value).toEqual({ secret: 1 })
    expect(d.ready.value).toBe(true)
    scope.stop()
  })

  it('never drops a save inside the write window (bug #2)', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({ writeDebounceMs: 500 }, 'docs/w'))!

    const p1 = d.saveData({ v: 1 })
    expect(setDoc).toHaveBeenCalledTimes(1)

    const p2 = d.saveData({ v: 2 })
    const p3 = d.saveData({ v: 3 })
    expect(setDoc).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(500)
    expect(setDoc).toHaveBeenCalledTimes(2)
    expect(setDoc.mock.calls[1][1]).toEqual({ v: 3 })
    await expect(Promise.all([p1, p2, p3])).resolves.toBeDefined()
    expect(d.error.value).toBeNull()
    scope.stop()
  })

  it('writes a queued save on dispose instead of losing it (bug #2)', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({ writeDebounceMs: 500 }, 'docs/x'))!
    d.saveData({ v: 1 })
    d.saveData({ v: 2 })
    scope.stop()
    await Promise.resolve()
    expect(setDoc).toHaveBeenCalledTimes(2)
    expect(setDoc.mock.calls[1][1]).toEqual({ v: 2 })
  })
})

describe('useFirebaseDoc writes', () => {
  it('updateFields and deleteData send a queued save first', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc<{ a: number }>({ writeDebounceMs: 500 }, 'docs/order'))!
    d.saveData({ a: 1 })
    d.saveData({ a: 2 }) // queued
    await d.updateFields({ a: 3 })
    await d.deleteData()
    expect(calls).toEqual(['set', 'set', 'update', 'delete'])
    expect(setDoc.mock.calls[1][1]).toEqual({ a: 2 })
    scope.stop()
  })

  it('canWrite recovers after canWriteRetryMs', async () => {
    vi.useFakeTimers()
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({ canWriteRetryMs: 1000 }, 'docs/retry'))!
    setDoc.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    await expect(d.saveData({ x: 1 })).rejects.toThrow('offline')
    expect(d.canWrite.value).toBe(false)
    expect(d.error.value).toBe('offline')
    await vi.advanceTimersByTimeAsync(1000)
    expect(d.canWrite.value).toBe(true)
    scope.stop()
  })

  it('loading is true until the first snapshot', () => {
    const scope = effectScope()
    const d = scope.run(() => useFirebaseDoc({}, 'docs/loading'))!
    expect(d.loading.value).toBe(true)
    expect(d.ready.value).toBe(false)
    live('docs/loading')[0].next(snap(null))
    expect(d.loading.value).toBe(false)
    expect(d.ready.value).toBe(true)
    expect(d.exists.value).toBe(false)
    scope.stop()
  })
})
