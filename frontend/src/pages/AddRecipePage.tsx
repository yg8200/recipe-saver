import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import {
  useCreateRecipe, useExtractFromImage, useExtractFromUrl, useSearchRecipes, useUploadImage,
} from '../api/recipes'
import ImageField from '../components/ImageField'
import type { Recipe, RecipeInput, RecipeSuggestion } from '../api/types'
import RecipeForm, { inputClass, primaryButtonClass, secondaryButtonClass } from '../components/RecipeForm'
import { ErrorMessage } from '../components/StatusViews'
import { useSearchHistory } from '../utils/searchHistory'

const TABS = [
  { id: 'link', label: 'מקישור' },
  { id: 'search', label: 'חיפוש ברשת' },
  { id: 'photo', label: 'מצילום' },
  { id: 'manual', label: 'הקלדה' },
] as const
type TabId = (typeof TABS)[number]['id']

export default function AddRecipePage() {
  // Active tab lives in the URL (?tab=photo) so the back button and refresh keep it
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: TabId = TABS.some((t) => t.id === searchParams.get('tab')) ? (searchParams.get('tab') as TabId) : 'link'

  const navigate = useNavigate()
  const openRecipe = (recipe: Recipe) => navigate(`/recipes/${recipe.id}`)

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">הוספת מתכון</h1>
        <p className="mt-1 text-ink/60">הדביקו קישור, חפשו ברשת, צלמו דף מספר בישול או הקלידו בעצמכם.</p>
      </div>

      <div role="tablist" className="flex gap-1 border-b border-brand-100">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setSearchParams({ tab: t.id }, { replace: true })}
            className={`-mb-px flex-1 whitespace-nowrap border-b-2 px-1.5 py-2.5 text-sm font-medium transition sm:flex-none sm:px-5 ${
              tab === t.id ? 'border-brand-600 text-ink' : 'border-transparent text-ink/55 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-brand-100 bg-surface p-4 sm:p-6">
        {tab === 'link' && <FromLink onSaved={openRecipe} />}
        {tab === 'search' && <FromSearch />}
        {tab === 'photo' && <FromPhoto onSaved={openRecipe} />}
        {tab === 'manual' && <Manual onSaved={openRecipe} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

function isYouTube(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    return ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host)
  } catch {
    return false // not a valid URL (yet) while the user is typing
  }
}

function isFacebook(url: string) {
  try {
    const host = new URL(url).hostname
    return host === 'fb.watch' || host === 'facebook.com' || host.endsWith('.facebook.com')
  } catch {
    return false
  }
}

function FromLink({ onSaved }: { onSaved: (r: Recipe) => void }) {
  const [url, setUrl] = useState('')
  const extract = useExtractFromUrl()
  const youtube = isYouTube(url)
  const facebook = isFacebook(url)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (url.trim()) extract.mutate(url.trim(), { onSuccess: onSaved })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">אתר מתכונים, סרטון יוטיוב או פוסט בפייסבוק</span>
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          dir="ltr"
          disabled={extract.isPending}
          className={inputClass}
        />
      </label>

      {url && (
        <p className="text-sm text-ink/60">
          {youtube
            ? 'סרטון יוטיוב: המתכון נקרא מתיאור הסרטון, והתמלול משלים את מה שחסר. תמונת הסרטון נשמרת כתמונת המנה.'
            : facebook
            ? 'פייסבוק: המתכון נקרא מטקסט הפוסט (חייב להיות כתוב שם), ותמונת הסרטון נשמרת כתמונת המנה. פוסטים פרטיים לא נתמכים.'
            : 'אתר: הדף נקרא והמתכון מחולץ באמצעות בינה מלאכותית. אם יש בדף תמונה של המנה, היא נשמרת גם.'}
        </p>
      )}

      {extract.isPending ? (
        <Working message={() => (youtube || facebook ? 'קוראים את הסרטון…' : 'קוראים את הדף…')} />
      ) : (
        <button type="submit" className={primaryButtonClass}>חילוץ מתכון</button>
      )}

      {extract.error && <ErrorMessage error={extract.error} />}
      {extract.error instanceof ApiError && extract.error.existingRecipeId && (
        <Link
          to={`/recipes/${extract.error.existingRecipeId}`}
          className="inline-block font-bold text-brand-700 underline"
        >
          לחצו כאן למעבר למתכון
        </Link>
      )}
    </form>
  )
}

// ---------------------------------------------------------------------------

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function FromSearch() {
  const [query, setQuery] = useState('')
  const search = useSearchRecipes()
  const history = useSearchHistory()
  // Opened searches live in the URL (?open=<id>,<id>), so Back from a saved recipe reopens them
  const [searchParams, setSearchParams] = useSearchParams()
  const openIdsIn = (params: URLSearchParams) => (params.get('open') ?? '').split(',').filter(Boolean).map(Number)
  const openIds = openIdsIn(searchParams)

  // Built from the latest URL, not this render's copy, so two quick taps don't undo each other
  function updateOpen(change: (ids: number[]) => number[]) {
    setSearchParams((prev) => {
      const ids = change(openIdsIn(prev))
      const next: Record<string, string> = { tab: 'search' }
      if (ids.length) next.open = ids.join(',')
      return next
    }, { replace: true })
  }

  function toggle(id: number) {
    updateOpen((ids) => (ids.includes(id) ? ids.filter((o) => o !== id) : [...ids, id]))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const text = query.trim()
    if (!text) return
    // A new search opens right away; older ones stay as they were
    search.mutate(text, {
      onSuccess: (results) => {
        const id = history.addSearch(text, results)
        updateOpen((ids) => [...ids, id])
      },
    })
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">איזה מתכון לחפש?</span>
          <input
            type="text"
            required
            maxLength={300}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="למשל: סלמון עם רוטב סויה ודבש"
            dir="auto"
            disabled={search.isPending}
            className={inputClass}
          />
        </label>
        <p className="text-sm text-ink/60">
          מתארים מנה ואפשר גם מצרכים שרוצים שיהיו בה. בינה מלאכותית מחפשת ברשת עד 5 מתכונים אמיתיים, ואפשר לשמור כמה שרוצים.
        </p>

        {search.isPending ? (
          // Estimated stages: the AI search takes ~5s, then every link is opened to make sure it exists
          <Working message={(seconds) => (seconds < 6 ? 'מחפשים מתכונים ברשת…' : 'בודקים שהקישורים פועלים…')} />
        ) : (
          <button type="submit" className={primaryButtonClass}>חיפוש מתכונים</button>
        )}
      </form>

      {search.error && <ErrorMessage error={search.error} />}

      {history.searches.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">חיפושים אחרונים</h2>
            <button onClick={history.clear} className="text-xs text-ink/50 underline hover:text-ink">ניקוי</button>
          </div>
          {/* Old results are stored in this browser: opening them again costs no AI call */}
          <ul className="space-y-2">
            {history.searches.map((s) => {
              const open = openIds.includes(s.id)
              return (
                <li key={s.id} className="rounded-xl border border-brand-100">
                  <button
                    onClick={() => toggle(s.id)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-3 px-4 py-3 pointer-coarse:py-3.5 text-start transition hover:bg-brand-50/60"
                  >
                    <span dir="auto" className="flex-1 truncate font-medium">{s.query}</span>
                    <span className="shrink-0 text-xs text-ink/50">{s.results.length} מתכונים</span>
                    <span aria-hidden className={`shrink-0 text-ink/50 transition ${open ? 'rotate-180' : ''}`}>▾</span>
                  </button>

                  {open && (
                    <div className="border-t border-brand-100 p-3">
                      {s.results.length === 0 ? (
                        <p className="px-1 py-2 text-sm text-ink/70">לא נמצאו מתכונים מתאימים. נסו לנסח את החיפוש אחרת.</p>
                      ) : (
                        <ul className="space-y-3">
                          {s.results.map((suggestion) => (
                            <SuggestionCard
                              key={suggestion.url}
                              suggestion={suggestion}
                              savedRecipeId={history.saved[suggestion.url]}
                              onSaved={(recipeId) => history.markSaved(suggestion.url, recipeId)}
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

// Each card has its own save request, so several recipes can be saved at the same time
function SuggestionCard({ suggestion, savedRecipeId, onSaved }: {
  suggestion: RecipeSuggestion
  savedRecipeId?: number
  onSaved: (recipeId: number) => void
}) {
  const extract = useExtractFromUrl()

  function save() {
    // mutateAsync, not mutate(..., { onSuccess }): it still records the save if the user left the page meanwhile
    extract.mutateAsync(suggestion.url).then((recipe) => onSaved(recipe.id), () => {})
  }

  return (
    <li className="space-y-3 rounded-xl border border-brand-100 bg-field p-4">
      <div className="space-y-1">
        <h3 dir="auto" className="font-semibold">{suggestion.title}</h3>
        <p dir="auto" className="text-sm text-ink/70">{suggestion.why}</p>
        <p dir="ltr" className="text-end text-xs text-ink/50">{hostOf(suggestion.url)}</p>
      </div>

      {extract.isPending ? (
        <Working message={() => 'קוראים את הדף ושומרים את המתכון…'} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {savedRecipeId ? (
            <>
              <span className="rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-bold text-brand-700">נשמר ✓</span>
              <Link to={`/recipes/${savedRecipeId}`} className={secondaryButtonClass}>למתכון</Link>
            </>
          ) : (
            <button onClick={save} className={primaryButtonClass}>שמירת המתכון</button>
          )}
          {/* noopener: the opened site can't control this tab */}
          <a href={suggestion.url} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>
            פתיחה באתר
          </a>
        </div>
      )}

      {extract.error && <ErrorMessage error={extract.error} />}
      {extract.error instanceof ApiError && extract.error.existingRecipeId && (
        <Link to={`/recipes/${extract.error.existingRecipeId}`} className="inline-block font-bold text-brand-700 underline">
          לחצו כאן למעבר למתכון
        </Link>
      )}
    </li>
  )
}

// ---------------------------------------------------------------------------

function FromPhoto({ onSaved }: { onSaved: (r: Recipe) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const extract = useExtractFromImage()

  // Free the last preview URL (browser memory) when the user leaves this tab or page
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  function choose(files: FileList | null) {
    const chosen = files?.[0]
    if (!chosen) return
    setFile(chosen)
    // HEIC can't be previewed by most browsers, so for those we show the file name instead
    setPreviewUrl(/\.(heic|heif)$/i.test(chosen.name) ? null : URL.createObjectURL(chosen))
    extract.reset() // clear an error from a previous attempt
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault() // otherwise the browser opens the dropped file itself
    setDragging(false)
    choose(e.dataTransfer.files)
  }

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-brand-200 hover:bg-brand-50/50'
        }`}
      >
        <input
          type="file"
          accept="image/*,.heic,.heif"
          className="sr-only"
          disabled={extract.isPending}
          onChange={(e) => choose(e.target.files)}
        />
        {previewUrl ? (
          <img src={previewUrl} alt="התמונה שנבחרה" className="max-h-72 rounded-xl object-contain" />
        ) : (
          <span className="text-4xl" aria-hidden>📷</span>
        )}
        <span className="font-medium">
          {file ? file.name : (
            <>
              <span className="pointer-coarse:hidden">גררו לכאן תמונה, או לחצו לבחירה</span>
              <span className="hidden pointer-coarse:inline">הקישו כדי לצלם או לבחור תמונה</span>
            </>
          )}
        </span>
        <span className="text-sm text-ink/50">JPEG, PNG או HEIC מאייפון. מתכון מודפס עובד הכי טוב</span>
      </label>

      {extract.isPending ? (
        <Working
          // Estimated stages, based on backend timing (~8s reading the photo, then the typo check)
          message={(seconds) => (seconds < 9 ? 'קוראים את הטקסט מהתמונה…' : 'בודקים שגיאות כתיב…')}
        />
      ) : (
        <button
          disabled={!file}
          onClick={() => file && extract.mutate(file, { onSuccess: onSaved })}
          className={primaryButtonClass}
        >
          חילוץ מתכון
        </button>
      )}

      {extract.error && <ErrorMessage error={extract.error} />}
    </div>
  )
}

// ---------------------------------------------------------------------------

function Manual({ onSaved }: { onSaved: (r: Recipe) => void }) {
  const create = useCreateRecipe()
  const uploadImage = useUploadImage()
  const [photo, setPhoto] = useState<File | null>(null)

  // Two requests: create the recipe, then attach the photo to it (the photo needs the new recipe's id).
  async function save(input: RecipeInput) {
    let recipe: Recipe
    try {
      recipe = await create.mutateAsync(input)
    } catch {
      return // the error is shown by the form through create.error
    }
    if (photo) {
      try {
        await uploadImage.mutateAsync({ id: recipe.id, file: photo })
      } catch {
        // The recipe is already saved; a failed photo shouldn't block it. It can be added from the edit page.
      }
    }
    onSaved(recipe)
  }

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="text-sm font-medium">תמונה של המנה <span className="text-xs font-normal text-ink/50">אופציונלי</span></h2>
        <ImageField onChoose={setPhoto} onRemove={photo ? () => setPhoto(null) : undefined} />
      </section>
      <RecipeForm
        submitLabel="שמירת מתכון"
        isSubmitting={create.isPending || uploadImage.isPending}
        serverError={create.error}
        onSubmit={save}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------

// Mounted fresh per request, so the counter needs no reset
function Working({ message }: { message: (seconds: number) => string }) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div role="status" className="flex items-center gap-3 rounded-xl bg-brand-50 px-4 py-3 text-brand-700">
      <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
      <span className="flex-1">{message(seconds)}</span>
      <span className="tabular-nums text-sm text-brand-700/70">{seconds} שנ׳</span>
    </div>
  )
}
