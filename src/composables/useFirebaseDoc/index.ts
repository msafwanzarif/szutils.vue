import { ref, computed, watch, Ref, ComputedRef, shallowRef, getCurrentScope, onScopeDispose } from 'vue'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, refEqual, DocumentData, DocumentReference, UpdateData } from 'firebase/firestore'
import { useFirebaseDb } from '../useFirebaseDb'
import { acquireDocListener, DocListenerHandle } from '../useFirebaseDocListener'

export interface UseFirebaseDocOptions<T extends DocumentData = DocumentData> {
  projectId?: string
  /**
   * Minimum gap between writes. A save inside this window is not dropped:
   * the newest data is kept and written once the window ends.
   */
  writeDebounceMs?: number
  mergeOnSave?: boolean
  /**
   * After a failed write, `canWrite` turns false; it turns true again after this
   * many ms (default 5000), or straight away after any successful write.
   * Set 0 to stay false until the document or user changes.
   */
  canWriteRetryMs?: number
  onUpdate?: (data: T | null) => void
}

export type UseFirebaseDoc<T extends DocumentData = DocumentData> = ReturnType<typeof useFirebaseDb> & {
  docRef: ComputedRef<DocumentReference | null>
  data: ComputedRef<T | null>
  /** true once the current document's first snapshot (or an error) has arrived */
  ready: ComputedRef<boolean>
  loading: Ref<boolean>
  error: Ref<string | null>
  exists: ComputedRef<boolean>
  path: ComputedRef<string>
  canWrite: Ref<boolean>
  saveData(newData: T): Promise<void>
  getData(): Promise<T | null>
  /** Update some fields; use Firestore's `deleteField()` as a value to remove one. Fails if the doc doesn't exist. */
  updateFields(fields: UpdateData<T>): Promise<void>
  /** Delete the document */
  deleteData(): Promise<void>
  changeDoc(path: string, ...pathSegments: string[]): void
  changeProject(projectId: string): void
}

type PendingWrite = {
  ref: DocumentReference
  data: DocumentData
  waiters: { resolve: () => void; reject: (err: unknown) => void }[]
}

export function useFirebaseDoc<T extends DocumentData = DocumentData>(
  options: UseFirebaseDocOptions<T>,
  inititalPath: string,
  ...pathSegments: string[]
): UseFirebaseDoc<T> {
  const { projectId, mergeOnSave = true, onUpdate } = options
  const CAN_WRITE_RETRY_MS = options.canWriteRetryMs ?? 5000

  // Make collection and document IDs reactive
  const currentPath = ref(inititalPath)
  const currentPathSegments = ref(pathSegments)

  // Use the base Firebase composable (it picks up the requested project when it's configured)
  const firebase = useFirebaseDb(projectId)

  const loading = ref(false)
  const error = ref<string | null>(null)
  const canWrite = ref(true)

  // Document reference
  const docRef = computed(() =>
    firebase.db.value ? doc(firebase.db.value, currentPath.value, ...currentPathSegments.value) : null
  )

  // Live data: one shared listener per document, swapped when the document or user changes
  const listener = shallowRef<DocListenerHandle<T> | null>(null)
  const data = computed(() => (listener.value?.data.value ?? null) as T | null)
  const ready = computed(() => listener.value?.ready.value ?? false)

  const userUid = computed(() => firebase.user.value?.uid ?? null)

  // Restarting on user change lets a listener that was refused before login retry
  watch([docRef, userUid], ([newRef]) => {
    const old = listener.value
    // acquire first so a listener shared with others is reused, not restarted
    listener.value = newRef ? acquireDocListener(newRef as DocumentReference<T>, loading, error) : null
    old?.release()
  }, { immediate: true })

  // --- canWrite ---
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  function allowWrites() {
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = null
    canWrite.value = true
  }
  function blockWrites() {
    canWrite.value = false
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = CAN_WRITE_RETRY_MS > 0 ? setTimeout(allowWrites, CAN_WRITE_RETRY_MS) : null
  }

  watch(userUid, allowWrites)

  // --- Writes ---
  let lastWriteTimestamp = 0
  const WRITE_DEBOUNCE_MS = options.writeDebounceMs ?? 500
  let pending: PendingWrite | null = null
  let pendingTimer: ReturnType<typeof setTimeout> | null = null

  /** Runs a write with loading/error/canWrite bookkeeping */
  async function tracked(write: () => Promise<void>) {
    loading.value = true
    error.value = null
    try {
      await write()
      allowWrites()
      // Note: data will be updated automatically via onSnapshot
    } catch (err) {
      blockWrites()
      error.value = (err as Error).message
      throw err
    } finally {
      loading.value = false
    }
  }

  async function flushPending() {
    if (pendingTimer) {
      clearTimeout(pendingTimer)
      pendingTimer = null
    }
    const job = pending
    pending = null
    if (!job) return
    lastWriteTimestamp = Date.now()
    try {
      await tracked(() => setDoc(job.ref, job.data, { merge: mergeOnSave }))
      job.waiters.forEach(w => w.resolve())
    } catch (err) {
      job.waiters.forEach(w => w.reject(err))
    }
  }

  function requireRef(): DocumentReference {
    if (!docRef.value) throw new Error('Document reference not available. Make sure Firebase is configured.')
    return docRef.value
  }

  /**
   * Save data to the document. Writes immediately unless another write happened
   * within `writeDebounceMs`; then only the newest data is written when the
   * window ends, and every caller's promise settles with that write.
   */
  function saveData(newData: T): Promise<void> {
    let target: DocumentReference
    try {
      target = requireRef()
    } catch (err) {
      return Promise.reject(err)
    }

    // A queued write for a different document goes out now, to its own document
    if (pending && !refEqual(pending.ref, target)) void flushPending()

    const sinceLast = Date.now() - lastWriteTimestamp
    if (!pending && sinceLast >= WRITE_DEBOUNCE_MS) {
      lastWriteTimestamp = Date.now()
      return tracked(() => setDoc(target, newData, { merge: mergeOnSave }))
    }

    return new Promise<void>((resolve, reject) => {
      if (!pending) pending = { ref: target, data: newData, waiters: [] }
      else pending.data = newData
      pending.waiters.push({ resolve, reject })
      if (!pendingTimer) {
        pendingTimer = setTimeout(() => { void flushPending() }, Math.max(0, WRITE_DEBOUNCE_MS - sinceLast))
      }
    })
  }

  async function updateFields(fields: UpdateData<T>): Promise<void> {
    const target = requireRef()
    await flushPending() // keep writes in order
    lastWriteTimestamp = Date.now()
    await tracked(() => updateDoc(target as DocumentReference<T>, fields))
  }

  async function deleteData(): Promise<void> {
    const target = requireRef()
    await flushPending() // a queued save must not recreate the doc afterwards
    lastWriteTimestamp = Date.now()
    await tracked(() => deleteDoc(target))
  }

  /**
   * Get current document data (one-time fetch)
   */
  async function getData(): Promise<T | null> {
    try {
      const target = requireRef()
      loading.value = true
      error.value = null
      const docSnap = await getDoc(target)
      return docSnap.exists() ? (docSnap.data() as T) : null
    } catch (err) {
      error.value = (err as Error).message
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Check if document exists
   */
  const exists = computed(() => data.value !== null)

  /**
   * Document Path
   */
  const path = computed(() => currentPath.value + (currentPathSegments.value.length ? '/' + currentPathSegments.value.join('/') : ''))

  /**
   * Change document reference
   */
  function changeDoc(path: string, ...pathSegments: string[]) {
    currentPath.value = path
    currentPathSegments.value = pathSegments
    allowWrites()
    // the write window is per document; a queued write still goes to its old document
    if (!pending) lastWriteTimestamp = 0
  }

  function changeProject(projectId: string) {
    firebase.useExisting(projectId)
  }

  watch(data, (newData) => {
    onUpdate?.(newData)
  }, { deep: true })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      // don't lose a queued write when the component/store goes away
      void flushPending()
      if (retryTimer) clearTimeout(retryTimer)
      listener.value?.release()
      listener.value = null
    })
  }

  return {
    // Extend firebase composable
    ...firebase,

    // Document-specific properties
    docRef,
    data,
    ready,
    loading,
    error,
    exists,
    path,
    canWrite,

    // Document-specific methods
    saveData,
    getData,
    updateFields,
    deleteData,
    changeDoc,
    changeProject
  }
}
