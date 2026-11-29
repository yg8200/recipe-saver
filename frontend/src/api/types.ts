// Mirrors the backend's Recipe.to_dict() (backend/src/models/recipe.py): keep the two in sync.
export interface Recipe {
  id: number
  title: string
  ingredients: string[]
  instructions: string[]
  prep_time_minutes: number | null
  cook_time_minutes: number | null
  servings: number | null
  rating: number | null // 1-5 stars, or null when not rated yet
  image_url: string | null // path of the dish photo, e.g. "/images/ab12.jpg", or null
  folder_ids: number[] // ids of the folders this recipe is in (a recipe can be in several)
  created_at: string | null
}

// Body for creating/updating a recipe: everything except the server-generated fields.
export type RecipeInput = Omit<Recipe, 'id' | 'created_at' | 'image_url' | 'folder_ids' | 'rating'>

// A named collection of recipes (e.g. "Grandma's dishes"). Mirrors Folder.to_dict() in the backend.
export interface Folder {
  id: number
  name: string
  recipe_count: number
  created_at: string | null
}

// One web search result from POST /recipes/search. Mirrors RecipeSuggestion in backend/src/schemas/recipe_suggestion.py.
export interface RecipeSuggestion {
  title: string
  url: string
  why: string // one sentence from the AI on how it matches the request
}

// What PATCH /recipes/<id> accepts: any of the form fields, plus the rating (null clears it).
export type RecipeUpdate = Partial<RecipeInput> & { rating?: number | null }
