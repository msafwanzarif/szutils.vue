import { ref as vueRef, onScopeDispose, getCurrentScope, Ref } from "vue";
import { onSnapshot, DocumentReference } from "firebase/firestore";

type RegistryEntry = {
  data: Ref<any>;
  /** true once the first snapshot (or an error) has arrived */
  ready: Ref<boolean>;
  listeners: number;
  unsubscribe: () => void;
  loadings: Set<Ref<boolean>>;
  errors: Set<Ref<string | null>>;
};

// One Firestore listener per document, shared by everyone who asks for it
const docRegistry = new Map<string, RegistryEntry>();

export interface DocListenerHandle<T = any> {
  data: Ref<T | null>;
  ready: Ref<boolean>;
  /** Stop using this listener. Safe to call more than once. */
  release: () => void;
}

function registryKey(docRef: DocumentReference<any>) {
  return `${docRef.firestore?.app.name}|${docRef.path}`;
}

/**
 * Get a shared listener for a document. Call `release()` when done; the
 * Firestore listener is stopped once its last user releases it.
 * A listener that errors (e.g. permission denied before login) is dropped
 * from the registry so the next acquire starts a fresh one.
 */
export function acquireDocListener<T = any>(
  docRef: DocumentReference<T>,
  loading?: Ref<boolean>,
  error?: Ref<string | null>
): DocListenerHandle<T> {
  const key = registryKey(docRef);
  let entry = docRegistry.get(key);

  if (!entry) {
    const created: RegistryEntry = {
      data: vueRef<T | null>(null),
      ready: vueRef(false),
      listeners: 0,
      unsubscribe: () => {},
      loadings: new Set(),
      errors: new Set(),
    };
    created.unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        created.data.value = snap.exists() ? (snap.data() as T) : null;
        created.ready.value = true;
        created.loadings.forEach((l) => (l.value = false));
        created.errors.forEach((e) => (e.value = null));
      },
      (err) => {
        console.error("Firestore listener error:", err);
        created.data.value = null;
        created.ready.value = true;
        created.loadings.forEach((l) => (l.value = false));
        created.errors.forEach((e) => (e.value = err.message));
        // Firestore has already closed this listener (unsubscribing again is a no-op);
        // forget it so the next acquire retries
        created.unsubscribe();
        if (docRegistry.get(key) === created) docRegistry.delete(key);
      }
    );
    docRegistry.set(key, created);
    entry = created;
  }

  const current = entry;
  current.listeners++;
  if (loading) {
    current.loadings.add(loading);
    loading.value = !current.ready.value;
  }
  if (error) current.errors.add(error);

  let released = false;
  function release() {
    if (released) return;
    released = true;
    current.listeners--;
    if (loading) current.loadings.delete(loading);
    if (error) current.errors.delete(error);
    if (current.listeners <= 0 && docRegistry.get(key) === current) {
      current.unsubscribe();
      docRegistry.delete(key);
    }
  }

  return { data: current.data as Ref<T | null>, ready: current.ready, release };
}

/**
 * Shared, reactive listener for one document. Released automatically when the
 * calling component or effect scope (e.g. a Pinia store) is disposed.
 */
export function useFirebaseDocListener<T = any>(
  docRef: DocumentReference<T>,
  loading?: Ref<boolean>,
  error?: Ref<string | null>
) {
  const { data, release } = acquireDocListener(docRef, loading, error);
  if (getCurrentScope()) onScopeDispose(release);
  return data;
}

/** @internal for tests */
export function __docRegistrySize() {
  return docRegistry.size;
}
