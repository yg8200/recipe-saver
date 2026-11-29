from pydantic import BaseModel, Field


class RecipeSuggestion(BaseModel):
    title: str = Field(description="Only the recipe's name, without the website or author name")
    url: str = Field(description="Link to the page with this one recipe, taken from the search results")
    why: str = Field(description="One short sentence on how this recipe matches the user's request")


# OpenAI needs an object at the top level, so the list is wrapped in a field.
class RecipeSearchResult(BaseModel):
    results: list[RecipeSuggestion] = Field(description="Up to 5 matching recipes, or an empty list")
