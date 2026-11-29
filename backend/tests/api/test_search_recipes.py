from unittest.mock import patch
import pytest

SEARCH = "src.api.search_recipes.search_recipes"

FAKE_RESULTS = [
    {"title": "Soy Glazed Salmon", "url": "https://example.com/soy-salmon", "why": "Salmon with soy sauce"},
    {"title": "Teriyaki Salmon", "url": "https://example.com/teriyaki", "why": "Soy-based glaze"},
]


# A valid query returns 200 with the results the search service found.
def test_search_returns_results_from_service(client):
    with patch(SEARCH, return_value=FAKE_RESULTS) as search:
        response = client.post("/recipes/search", json={"query": "salmon with soy sauce"})

    assert response.status_code == 200
    assert response.get_json() == {"results": FAKE_RESULTS}
    search.assert_called_once_with("salmon with soy sauce")


# Spaces around the query are removed before it reaches the search service.
def test_search_trims_query_before_calling_service(client):
    with patch(SEARCH, return_value=FAKE_RESULTS) as search:
        response = client.post("/recipes/search", json={"query": "  salmon  "})

    assert response.status_code == 200
    search.assert_called_once_with("salmon")


# A request with no JSON body is rejected without calling the search service.
def test_search_without_body_returns_400(client):
    with patch(SEARCH) as search:
        response = client.post("/recipes/search")

    assert response.status_code == 400
    assert response.get_json() == {"error": "Request body must be a valid JSON object"}
    search.assert_not_called()


# A body without a 'query' key is rejected without calling the search service.
def test_search_without_query_returns_400(client):
    with patch(SEARCH) as search:
        response = client.post("/recipes/search", json={})

    assert response.status_code == 400
    assert response.get_json() == {"error": "'query' is required"}
    search.assert_not_called()


# A query that is not a string is rejected without calling the search service.
def test_search_non_string_query_returns_400(client):
    with patch(SEARCH) as search:
        response = client.post("/recipes/search", json={"query": 3})

    assert response.status_code == 400
    assert response.get_json() == {"error": "'query' must be a string"}
    search.assert_not_called()


# An empty or whitespace-only query is rejected without calling the search service.
@pytest.mark.parametrize("query", ["", "   "])
def test_search_blank_query_returns_400(client, query):
    with patch(SEARCH) as search:
        response = client.post("/recipes/search", json={"query": query})

    assert response.status_code == 400
    assert response.get_json() == {"error": "'query' must not be blank"}
    search.assert_not_called()


# A query longer than 300 characters is rejected without calling the search service.
def test_search_query_over_300_chars_returns_400(client):
    with patch(SEARCH) as search:
        response = client.post("/recipes/search", json={"query": "a" * 301})

    assert response.status_code == 400
    assert response.get_json() == {"error": "'query' must be at most 300 characters"}
    search.assert_not_called()


# A query of exactly 300 characters is still accepted (the limit is inclusive).
def test_search_query_of_300_chars_is_accepted(client):
    with patch(SEARCH, return_value=FAKE_RESULTS):
        response = client.post("/recipes/search", json={"query": "a" * 300})

    assert response.status_code == 200
    assert response.get_json() == {"results": FAKE_RESULTS}


# When the search service fails, the route answers 502 without leaking the error details.
def test_search_service_error_returns_502_without_details(client):
    with patch(SEARCH, side_effect=RuntimeError("secret detail")):
        response = client.post("/recipes/search", json={"query": "salmon"})

    assert response.status_code == 502
    assert "secret detail" not in response.get_data(as_text=True)
