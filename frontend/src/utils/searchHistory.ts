import { useState } from 'react'
import type { RecipeSuggestion } from '../api/types'

const KEY = 'recipeSearchHistory'
const MAX_SEARCHES = 10

export interface SearchEntry {
  id: number // creation time in ms, also used in the URL (?s=)
  query: string
  results: RecipeSuggestion[]
}

interface History {
  searches: SearchEntry[] // newest first
  saved: Record<string, number> // link -> id of the recipe saved from it, shared by all searches
}

const EMPTY: History = { searches: [], saved: {} }

// Used when localStorage is blocked, so the history still works for this visit
let memory: History = EMPTY

function isEntry(value: unknown): value is SearchEntry {
  const e = value as SearchEntry
  return !!e && typeof e.id === 'number' && typeof e.query === 'string' && Array.isArray(e.results)
}

function load(): History {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<History> | null
    if (!parsed) return memory
    return {
      searches: Array.isArray(parsed.searches) ? parsed.searches.filter(isEntry) : [],
      saved: parsed.saved && typeof parsed.saved === 'object' ? parsed.saved : {},
    }
  } catch {
    return memory
  }
}

function write(history: History) {
  memory = history
  try {
    localStorage.setItem(KEY, JSON.stringify(history))
  } catch {
    // best effort: still kept in memory for this visit
  }
}

export function useSearchHistory() {
  const [history, setHistory] = useState(load)

  // Read fresh from storage each time: a save can finish after the user already left the page
  function change(update: (h: History) => History) {
    const next = update(load())
    write(next)
    setHistory(next)
  }

  function addSearch(query: string, results: RecipeSuggestion[]): number {
    const entry = { id: Date.now(), query, results }
    change((h) => ({
      ...h,
      // The same text searched again replaces the older entry instead of appearing twice
      searches: [entry, ...h.searches.filter((s) => s.query !== query)].slice(0, MAX_SEARCHES),
    }))
    return entry.id
  }

  function markSaved(url: string, recipeId: number) {
    change((h) => ({ ...h, saved: { ...h.saved, [url]: recipeId } }))
  }

  function clear() {
    change(() => EMPTY)
  }

  return { searches: history.searches, saved: history.saved, addSearch, markSaved, clear }
}
