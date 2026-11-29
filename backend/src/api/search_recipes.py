from flask import Blueprint, jsonify, request
from src.services.recipe_search import search_recipes

search_recipe_bp = Blueprint("search_recipe", __name__)


@search_recipe_bp.route("/recipes/search", methods=["POST"])
def search_recipe():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be a valid JSON object"}), 400
    if "query" not in data:
        return jsonify({"error": "'query' is required"}), 400

    query = data["query"]
    if not isinstance(query, str):
        return jsonify({"error": "'query' must be a string"}), 400

    query = query.strip()
    if not query:
        return jsonify({"error": "'query' must not be blank"}), 400
    if len(query) > 300:
        return jsonify({"error": "'query' must be at most 300 characters"}), 400

    try:
        results = search_recipes(query)
    except Exception:
        # The AI is an outside service: 502, and no str(e) so internals don't leak.
        return jsonify({"error": "Recipe search is unavailable, try again later"}), 502

    return jsonify({"results": results}), 200

    