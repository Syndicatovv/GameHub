import json
from pathlib import Path

import requests
from flask import Flask, jsonify, request
from flask_cors import CORS
from parsers.universal import (
    fetch_page,
    get_combined_game_data,
    get_html_images,
    select_game_images,
)

app = Flask(__name__)
GAMES_FILE = Path(__file__).resolve().parent.parent / "games.json"

CORS(
    app,
    resources={
        r"/import-game": {
            "origins": ["http://127.0.0.1:3000", "http://localhost:3000"]
        },
        r"/add-game": {"origins": ["http://127.0.0.1:3000", "http://localhost:3000"]},
    },
)


@app.route("/import-game", methods=["POST"])
def import_game():
    data = request.get_json(silent=True) or {}
    url = data.get("url", "")

    try:
        soup = fetch_page(url)

        html_images = get_html_images(soup, url)

        selected_images = select_game_images(html_images)

        print("SELECTED ICON:", selected_images["icon"])
        print("SELECTED COVER:", selected_images["cover"])

        print("HTML IMAGES FOUND:", len(html_images))

        for image_url in html_images[:15]:
            print("IMAGE:", image_url)

        game_data = get_combined_game_data(soup)

        print("COMBINED GAME DATA:", game_data)

        title = game_data["title"]
        description = game_data["description"]
        developer = game_data["developer"]
        image = game_data["image"]
        genre = game_data["genre"]
        platform = game_data["platform"]

        icon = selected_images["icon"]

        return jsonify(
            {
                "title": title,
                "description": description,
                "image": image,
                "icon": icon,
                "developer": developer,
                "url": url,
                "genre": genre,
                "platform": platform,
            }
        )

    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    except requests.RequestException as error:
        return jsonify({"error": f"Could not load website: {error}"}), 500


@app.route("/add-game", methods=["POST"])
def add_game():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid game data"}), 400

    required_fields = ["id", "title", "gameUrl"]

    for field in required_fields:
        if not isinstance(data.get(field), str) or not data[field].strip():
            return jsonify({"error": f"Field '{field}' is required"}), 400

    try:
        with GAMES_FILE.open("r", encoding="utf-8") as file:
            games = json.load(file)

        if not isinstance(games, list):
            return jsonify({"error": "Invalid games.json structure"}), 500

        for existing_game in games:
            if (
                existing_game.get("id") == data["id"]
                or existing_game.get("gameUrl") == data["gameUrl"]
            ):
                return jsonify({"error": "This game already exists"}), 409

        games.append(data)

        temp_file = GAMES_FILE.with_suffix(".tmp")

        with temp_file.open("w", encoding="utf-8") as file:
            json.dump(games, file, ensure_ascii=False, indent=4)

        temp_file.replace(GAMES_FILE)

        return jsonify({"message": "Game added successfully", "game": data}), 201

    except (OSError, json.JSONDecodeError) as error:
        print("Save error:", error)

        return jsonify({"error": "Failed to save game"}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
