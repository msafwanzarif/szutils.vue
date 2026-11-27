# useFirebaseDoc

A Vue 3 composable for one Firestore document: live data, safe saving, document switching, and automatic cleanup. It includes everything from [`useFirebaseDb`](../useFirebaseDb).

## Features

✅ **Live data** via a shared `onSnapshot` listener (one per document, however many components use it)
✅ **No lost writes**: rapid saves are combined, never dropped
✅ **Document switching** at runtime with `changeDoc`
✅ **Retries after login**: a listener refused before sign-in restarts when the user changes
✅ **Automatic cleanup** when the component or effect scope (e.g. a Pinia store) is disposed
✅ **Typed data** with a generic: `useFirebaseDoc<Settings>(…)`
✅ `updateFields` (partial update) and `deleteData`

## Basic Usage

```vue
<script setup lang="ts">
import { useFirebaseDoc } from 'szutils.vue'

interface Post { title: string; content: string }

// options, then the document path (as one string or segments)
const post = useFirebaseDoc<Post>({
  onUpdate: (data) => console.log('Changed:', data),
}, 'posts', 'my-post-123')

await post.saveData({ title: 'My Blog Post', content: 'Hello world!' })
</script>

<template>
  <div v-if="!post.ready">Loading…</div>
  <div v-else-if="post.error">Error: {{ post.error }}</div>
  <pre v-else-if="post.exists">{{ post.data }}</pre>
  <p v-else>No document at {{ post.path }}</p>
</template>
```

## API

```ts
useFirebaseDoc<T>(options: UseFirebaseDocOptions<T>, path: string, ...pathSegments: string[])
```

### Options

| Option | Default | Description |
|---|---|---|
| `projectId` | first app | Firebase app/project to use; picked up as soon as it's configured |
| `mergeOnSave` | `true` | `saveData` merges into the existing document |
| `writeDebounceMs` | `500` | Minimum gap between writes (see below) |
| `canWriteRetryMs` | `5000` | After a failed write, `canWrite` turns true again after this many ms (0 = wait for a doc/user change) |
| `onUpdate(data)` | | Called whenever the live data changes |

### Reactive properties

| Name | Type | Description |
|---|---|---|
| `data` | `ComputedRef<T \| null>` | Live document data (`null` if missing) |
| `ready` | `ComputedRef<boolean>` | First snapshot (or an error) has arrived |
| `exists` | `ComputedRef<boolean>` | Document exists |
| `loading` | `Ref<boolean>` | Waiting for the first snapshot, or a read/write is in progress |
| `error` | `Ref<string \| null>` | Last error message |
| `canWrite` | `Ref<boolean>` | `false` after a failed write, until it recovers |
| `docRef` | `ComputedRef<DocumentReference \| null>` | Current reference |
| `path` | `ComputedRef<string>` | Current path |

Plus everything from `useFirebaseDb` (`user`, `authReady`, `isAuthenticated`, `login`, …).

### Methods

#### `saveData(data: T): Promise<void>`

Writes straight away unless another write happened within `writeDebounceMs`. Then only the **newest** data is kept and written when the window ends; every caller's promise settles with that write. A queued write is still sent if the component unmounts, and always goes to the document it was saved for, even after `changeDoc`.

#### `updateFields(fields): Promise<void>`

Updates only the given fields (the document must exist). Remove a field with `deleteField()`:

```ts
import { deleteField } from 'szutils.vue'
await post.updateFields({ content: 'Edited', draftNote: deleteField() })
```

#### `deleteData(): Promise<void>`

Deletes the document. Any queued save is written first, so it can't recreate the document afterwards.

#### `getData(): Promise<T | null>`

One-time read.

#### `changeDoc(path, ...pathSegments)`

Switches to another document; the old listener is released.

```ts
post.changeDoc('posts', 'another-post')
post.changeDoc(`users/${uid}/settings/app`)
```

#### `changeProject(projectId)`

Switches to another initialised Firebase app.

## Lifecycle

- One shared listener per document; it stops when the last user releases it
- Switching documents releases the old listener
- Changing user restarts the listener, so documents refused before login load after it
- Disposing the component or effect scope releases the listener and sends any queued write

## Requirements

- Vue 3.3+
- Firebase 10+ (a peer dependency: install it in your app)

## Demo

See [`Demo.vue`](./Demo.vue).
