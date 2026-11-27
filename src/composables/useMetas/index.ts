import { ref, computed } from 'vue'
import { generateId } from '../../utility'

type MetaValue = string | number | boolean | null | string[] | number[]
type MetaRecord = Record<string, MetaValue>

const RESERVED = new Set(['id', 'label', 'note', 'tags'])

function warnReserved(key: string) {
  console.warn(`useMetas: "${key}" is a built-in field; use its own setter instead of setMeta`)
}

export function useMetas(options?: {
  id?: string
  label?: string
}) {
  const id = ref(options?.id || generateId())
  const label = ref(options?.label ?? '')
  const note = ref('')
  const tags = ref<string[]>([])
  const customs = ref<MetaRecord>({})

  const metaFunctions = {
    // Tags
    addTags(...newTags: string[]) {
      for (const tag of newTags.flat()) {
        if (!tags.value.includes(tag)) {
          tags.value.push(tag)
        }
      }
    },

    removeTags(...tagsToRemove: string[]) {
      const toRemove = new Set(tagsToRemove.flat())
      tags.value = tags.value.filter(tag => !toRemove.has(tag))
    },

    clearTags() {
      tags.value = []
    },

    hasTag(tag: string) {
      return tags.value.includes(tag)
    },

    getTags(): string[] {
      return [...tags.value]
    },

    // Label / Note
    setLabel(newLabel: string) {
      label.value = newLabel
    },

    setNote(newNote: string) {
      note.value = newNote
    },

    // Customs
    /** Set a custom key. The built-in keys (id, label, note, tags) are ignored; use their own setters. */
    setMeta(key: string, value: MetaValue) {
      if (RESERVED.has(key)) return warnReserved(key)
      customs.value[key] = value
    },

    getMeta(key: string): MetaValue | undefined {
      return meta.value[key]
    },

    setMetas(obj: MetaRecord) {
      const allowed: MetaRecord = {}
      for (const [k, v] of Object.entries(obj)) {
        if (RESERVED.has(k)) warnReserved(k)
        else allowed[k] = v
      }
      customs.value = { ...customs.value, ...allowed }
    },

    /** Delete a custom key */
    removeMeta(key: string) {
      if (!(key in customs.value)) return
      const { [key]: _removed, ...rest } = customs.value
      customs.value = rest
    },

    // Serialization
    toJSON(): MetaRecord {
      return {
        ...customs.value,
        id: id.value,
        label: label.value,
        note: note.value,
        tags: [...tags.value],
      }
    },

    fromJSON(data: Partial<MetaRecord>) {
      // empty strings are real values (a cleared label/note), so load them too
      if (typeof data.id === 'string' && data.id) id.value = data.id
      if (typeof data.label === 'string') label.value = data.label
      if (typeof data.note === 'string') note.value = data.note
      if (Array.isArray(data.tags)) tags.value = data.tags.map(String)

      customs.value = Object.entries(data)
        .filter(([key]) => !RESERVED.has(key))
        .reduce((acc, [k, v]) => {
          acc[k] = v as MetaValue
          return acc
        }, {} as MetaRecord)
    }
  }

  const meta = computed<MetaRecord>(() => ({
    ...customs.value,
    id: id.value,
    label: label.value,
    note: note.value,
    tags: [...tags.value],
  }))

  return {
    id,
    label,
    note,
    tags,
    meta,
    metaFunctions,
  }
}
