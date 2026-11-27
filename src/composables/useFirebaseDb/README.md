# useFirebaseDb

A Vue 3 composable for Firebase app setup, reactive authentication and Firestore access.

## Features

✅ **App management**: configure at runtime, or pick up an app configured elsewhere (even later)
✅ **Reactive auth**: `user`, `isAuthenticated`, plus `authReady` so the UI doesn't flash "logged out"
✅ **Email/password and Google sign-in**, with a redirect fallback when the popup is blocked
✅ **Password reset and email verification**
✅ **Multi-project**: several Firebase apps side by side
✅ **Works in components and Pinia stores**; listeners are cleaned up with the scope

## Basic Usage

```vue
<script setup>
import { useFirebaseDb } from 'szutils.vue'
import { doc, getDoc } from 'firebase/firestore'

const firebase = useFirebaseDb()

firebase.setConfig({
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  appId: "1:123456789:web:abcdef"
})

await firebase.login('user@example.com', 'password')
// or: await firebase.signup(email, password)
// or: await firebase.loginWithGoogle()

const snap = await getDoc(doc(firebase.db.value, 'collection', 'documentId'))
</script>

<template>
  <p v-if="!firebase.authReady">Checking sign-in…</p>
  <p v-else-if="firebase.isAuthenticated">Signed in as {{ firebase.userEmail }}</p>
  <p v-else>Signed out</p>
</template>
```

## API

```ts
useFirebaseDb(projectId?: string)
```

With `projectId`, only that app is used, and it's picked up as soon as it's initialised (for example by `setConfig` in a store). Without it, the first initialised app is used.

### Reactive properties

| Name | Type | Description |
|---|---|---|
| `app` | `Ref<FirebaseApp \| null>` | Current app |
| `auth` | `ComputedRef<Auth \| null>` | Auth instance |
| `db` | `ComputedRef<Firestore \| null>` | Firestore instance |
| `user` | `Ref<User \| null>` | Signed-in user |
| `userEmail` | `ComputedRef<string \| null>` | |
| `authReady` | `Ref<boolean>` | Firebase has reported the sign-in state for this app |
| `isAuthenticated` | `ComputedRef<boolean>` | |
| `isEmailVerified` | `ComputedRef<boolean>` | |
| `isSet` | `ComputedRef<boolean>` | An app and Firestore are available |
| `currentId` | `ComputedRef<string \| null>` | Current project id |

`firebaseAppList` (exported separately) is a global ref of initialised project ids.

### Methods

| Method | Description |
|---|---|
| `setConfig(config)` | Initialise (or reuse) the app named after `config.projectId` and use it |
| `useExisting(projectId?)` | Use an initialised app: that project, or the first |
| `login(email, password)` | Returns the user |
| `signup(email, password)` | Returns the new user |
| `logout()` | |
| `loginWithGoogle({ redirect? })` | Popup; falls back to a full-page redirect if the popup is blocked or unsupported. `redirect: true` always redirects. After a redirect the page reloads and `user` fills in automatically |
| `resetPassword(email)` | Sends a password-reset email |
| `sendVerificationEmail()` | Sends the signed-in user a verification email |
| `refreshUser()` | Re-reads the user (e.g. after they verify their email) |
| `getList()` | Initialised project ids |

Errors from sign-in methods are thrown for you to handle; nothing is logged to the console.

## Multi-project

```ts
const main = useFirebaseDb()
main.setConfig(mainConfig)

const analytics = useFirebaseDb('analytics-project')
analytics.setConfig(analyticsConfig)
```

## Error handling

```ts
try {
  await firebase.login(email, password)
} catch (err) {
  // err.code, e.g. 'auth/invalid-credential', 'auth/too-many-requests'
}
```

## Requirements

- Vue 3.3+
- Firebase 10+ (a peer dependency: install it in your app)

## Demo

See [`Demo.vue`](./Demo.vue).
