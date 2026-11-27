# useFirebaseDocListener

A shared, reference-counted Firestore document listener. However many components ask for the same document, there's **one** `onSnapshot` listener, and it stops when the last one is done with it. [`useFirebaseDoc`](../useFirebaseDoc) uses it internally; use it directly when you only need live data.

## Features

- One listener per document (per Firebase app), shared by every user
- Stops automatically when the last user releases it, so reads stop being billed
- A listener that errors (e.g. permission denied before login) is discarded, so the next request starts fresh
- Released automatically when the component or effect scope (e.g. a Pinia store) is disposed
- Optional `loading` and `error` refs, updated for every user of the listener

## Basic Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { doc } from 'firebase/firestore'
import { useFirebaseDb, useFirebaseDocListener } from 'szutils.vue'

interface Profile { name: string }

const { db } = useFirebaseDb()
const loading = ref(true)
const error = ref<string | null>(null)

const profile = useFirebaseDocListener<Profile>(doc(db.value!, 'users', 'alice'), loading, error)
</script>

<template>
  <p v-if="loading">Loading…</p>
  <p v-else-if="error">{{ error }}</p>
  <p v-else>{{ profile?.name ?? 'No profile' }}</p>
</template>
```

## API

### `useFirebaseDocListener<T>(docRef, loading?, error?)`

Returns `Ref<T | null>` (`null` when the document doesn't exist or the listener failed). Released when the current component/effect scope is disposed.

### `acquireDocListener<T>(docRef, loading?, error?)`

The same, with manual control; for code that isn't tied to one scope, or switches documents itself.

```ts
const handle = acquireDocListener(ref)
handle.data.value   // T | null
handle.ready.value  // first snapshot (or an error) has arrived
handle.release()    // done; safe to call more than once
```

| Parameter | Description |
|---|---|
| `docRef` | Firestore `DocumentReference` |
| `loading` | Optional `Ref<boolean>`: `true` until the first snapshot |
| `error` | Optional `Ref<string \| null>`: set on listener errors, cleared on the next snapshot |

## How it works

- Listeners are kept in a registry keyed by app name + document path
- Each request increases a count; `release()` decreases it, and at zero the Firestore listener is stopped and removed
- On error the entry is removed straight away, so a later request (for example after the user signs in) opens a new listener instead of reusing the failed one

## Notes

- To follow a different document, release the old handle and acquire a new one (`useFirebaseDoc` does this for you)
- Data is shared: every user of a document sees the same ref
