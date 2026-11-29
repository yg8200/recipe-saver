from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin

from curl_cffi import requests

from src.services.ai_client import get_openai_client, get_openai_model
from src.services.url_safety import is_public_http_url
from src.schemas.recipe_suggestion import RecipeSearchResult

MAX_REDIRECTS = 3


def page_exists(url: str) -> bool:
    """True only if the link is safe to fetch and the page answers 200. Never raises."""
    try:
        # Follow redirects by hand so every hop gets the SSRF check
        for _ in range(MAX_REDIRECTS + 1):
            if not is_public_http_url(url):
                return False
            response = requests.get(url, impersonate="chrome124", timeout=5, allow_redirects=False)
            if 300 <= response.status_code < 400 and response.headers.get("location"):
                url = urljoin(url, response.headers["location"])
                continue
            return response.status_code == 200
    except Exception:
        return False
    return False  # too many redirects


def search_recipes(query: str) -> list[dict]:
    client = get_openai_client()
    response = client.responses.parse(
        model=get_openai_model("OPENAI_SEARCH_MODEL", default="gpt-4o"),
        instructions=(
            "You help a home cook find recipes on the internet. "
            "The user describes the dish they want, and may name ingredients it should "
            "include. The request may be in Hebrew or English.\n"
            "Search the web and return up to 5 different recipes that match the request.\n"
            "RULES:\n"
            "- Use only URLs that appeared in your search results. Never invent or guess a URL.\n"
            "- Each URL must be a page with one specific recipe (a recipe site, a blog post, "
            "a YouTube video or a Facebook video), not a search page or a list of many recipes.\n"
            "- Add the word 'kosher' to your web searches ('כשר' if the request is in Hebrew). "
            "This is only for searching: never write 'kosher' or 'כשר' in the title or the why.\n"
            "- title: only the recipe's name as written on that page, without the website, "
            "blog or author name (e.g. 'סלמון עם סויה ודבש', not 'סלמון עם סויה ודבש — Sweet Dooly').\n"
            "- why: one short sentence on how this recipe matches the request, in the "
            "language of the request. Only mention ingredients the page really uses. "
            "Do not mention kashrut.\n"
            "- If nothing matches, return an empty list."
        ),
        input=query,
        # Hosted tool: OpenAI runs the searches itself, the model decides when and how often.
        tools=[{"type": "web_search"}],
        # Without this the model sometimes skips searching and invents links from memory.
        tool_choice="required",
        text_format=RecipeSearchResult,
    )

    suggestions = [suggestion.model_dump() for suggestion in response.output_parsed.results]

    # The model can still invent links; check them all at once so 5 slow sites cost ~5s, not ~25s.
    with ThreadPoolExecutor(max_workers=5) as pool:
        exists = list(pool.map(page_exists, [s["url"] for s in suggestions]))

    return [s for s, ok in zip(suggestions, exists) if ok]