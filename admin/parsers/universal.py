import ipaddress
import json
import re
import socket
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup


def validate_url(url):
    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only HTTP and HTTPS links are allowed")

    if not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Invalid URL")

    if parsed.port not in (None, 80, 443):
        raise ValueError("Unsupported port")

    try:
        addresses = socket.getaddrinfo(
            parsed.hostname,
            parsed.port or (443 if parsed.scheme == "https" else 80),
        )
    except socket.gaierror:
        raise ValueError("Could not resolve website address")

    for address in addresses:
        ip = ipaddress.ip_address(address[4][0])

        if not ip.is_global:
            raise ValueError("Local and private addresses are not allowed")


def fetch_page(url, max_redirects=5):
    for _ in range(max_redirects + 1):
        validate_url(url)

        with requests.get(
            url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=15,
            allow_redirects=False,
            stream=True,
        ) as response:
            if response.is_redirect:
                url = urljoin(url, response.headers["Location"])
                continue

            response.raise_for_status()
            content = bytearray()

            for chunk in response.iter_content(65536):
                content.extend(chunk)

                if len(content) > 5_000_000:
                    raise ValueError("Website page is too large")

        soup = BeautifulSoup(bytes(content), "html.parser")
        soup.page_url = url
        return soup

    raise ValueError("Too many redirects")


def get_meta(soup, *names):
    for name in names:
        name = name.lower()

        def matches(value, expected=name):
            return value and value.lower() == expected

        tag = soup.find("meta", attrs={"property": matches})

        if not tag:
            tag = soup.find("meta", attrs={"name": matches})

        if tag and tag.get("content"):
            return tag["content"].strip()

    return ""


def get_jsonld_items(soup):
    items = []

    def extract(data):
        if isinstance(data, dict):
            items.append(data)

            for value in data.values():
                extract(value)

        elif isinstance(data, list):
            for value in data:
                extract(value)

    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.get_text())
        except (json.JSONDecodeError, TypeError):
            continue

        extract(data)

    return items


def get_game_items(soup):
    game_types = {
        "Game",
        "VideoGame",
        "SoftwareApplication",
        "WebApplication",
    }

    items = get_jsonld_items(soup)
    game_items = []

    for item in items:
        item_type = item.get("@type", [])

        if isinstance(item_type, str):
            item_type = [item_type]

        normalized_types = {
            value.rstrip("/").split("/")[-1]
            for value in item_type
            if isinstance(value, str)
        }

        if normalized_types & game_types:
            game_items.append(item)

    return game_items


def normalize_game_item(item):
    author = item.get("author", {})
    image = item.get("image", {})
    genre = item.get("genre", [])

    if isinstance(author, dict):
        developer = author.get("name", "")
    elif isinstance(author, str):
        developer = author
    else:
        developer = ""

    if isinstance(image, dict):
        image_url = image.get("url") or image.get("contentUrl", "")
    elif isinstance(image, str):
        image_url = image
    else:
        image_url = ""

    if isinstance(genre, list):
        genre = ", ".join(str(value) for value in genre)
    elif not isinstance(genre, str):
        genre = ""

    return {
        "title": item.get("name", ""),
        "developer": developer,
        "description": item.get("description", ""),
        "genre": genre,
        "platform": item.get("operatingSystem", ""),
        "url": item.get("url", ""),
        "image": image_url,
        "releaseDate": item.get("datePublished", ""),
        "updatedDate": item.get("dateModified", ""),
    }


def get_jsonld_game_data(soup):
    game_items = get_game_items(soup)

    normalized_games = [normalize_game_item(item) for item in game_items]

    return normalized_games


def get_html_metadata(soup):
    return {
        "title": get_meta(
            soup,
            "og:title",
            "twitter:title",
            "title",
        ),
        "description": get_meta(
            soup,
            "og:description",
            "twitter:description",
            "description",
        ),
        "image": get_meta(
            soup,
            "og:image",
            "twitter:image",
            "twitter:image:src",
        ),
        "developer": get_meta(
            soup,
            "author",
            "article:author",
        ),
        "genre": get_meta(
            soup,
            "game:genre",
            "genre",
            "article:section",
            "category",
        ),
        "platform": get_meta(
            soup,
            "game:platform",
            "platform",
            "application:operating_system",
        ),
    }


def clean_title(title):
    title = re.sub(
        r"\s*[-|–—:]?\s*(🕹️\s*)?(play\s+(it\s+)?(now\s+)?(online\s+)?(for\s+free\s+)?)?"
        r"(on|at)\s+(crazygames|playgama)(\.com)?.*$",
        "",
        title or "",
        flags=re.IGNORECASE,
    )
    title = re.sub(
        r"\s*[-|–—]\s*(crazygames|playgama)(\.com)?.*$",
        "",
        title,
        flags=re.IGNORECASE,
    )
    return title.strip()


def get_playgama_description(soup):
    """Read the game's own description from Playgama's embedded page data."""
    pattern = re.compile(r'\bgame:\{id:.*?,description:("(?:\\.|[^"\\])*")', re.DOTALL)

    for script in soup.find_all("script"):
        match = pattern.search(script.get_text())

        if not match:
            continue

        try:
            text = json.loads(match.group(1))
        except json.JSONDecodeError:
            continue

        return BeautifulSoup(text, "html.parser").get_text().strip()

    return ""


def is_crazygames(url):
    host = urlparse(url or "").hostname or ""
    return host == "crazygames.com" or host.endswith(".crazygames.com")


def get_crazygames_game(soup):
    script = soup.find("script", id="__NEXT_DATA__")

    if not script:
        return {}

    try:
        game = json.loads(script.get_text())["props"]["pageProps"]["game"]
    except (json.JSONDecodeError, KeyError, TypeError):
        return {}

    return game if isinstance(game, dict) else {}


def html_to_text(html):
    soup = BeautifulSoup(html or "", "html.parser")
    paragraphs = [p.get_text(" ", strip=True) for p in soup.find_all(["p", "li"])]
    return "\n\n".join(p for p in paragraphs if p) or soup.get_text(" ", strip=True)


def crazygames_cover(game, size):
    path = (game.get("covers") or {}).get(size) or ""

    if not path or path.endswith("upcoming.png"):
        return ""

    return urljoin("https://imgs.crazygames.com/", path)


def apply_crazygames_data(game_data, game):
    description = "\n\n".join(
        filter(
            None,
            (
                html_to_text(game.get("descriptionFirst")),
                html_to_text(game.get("descriptionRest")),
            ),
        )
    )

    game_data["title"] = game.get("name") or game_data.get("title", "")
    game_data["description"] = description

    developer = game.get("developer") or game.get("developerName")
    if isinstance(developer, dict):
        developer = developer.get("name")
    if isinstance(developer, str):
        game_data["developer"] = developer

    category = game.get("category")
    if isinstance(category, dict):
        category = category.get("name")
    if isinstance(category, str):
        game_data["genre"] = category

    platforms = ["PC"]
    if game.get("androidFriendly"):
        platforms.append("Android")
    if game.get("iosFriendly"):
        platforms.append("iOS")
    game_data["platform"] = ", ".join(platforms)

    game_data["image"] = crazygames_cover(game, "16x9") or game_data.get("image", "")


def get_combined_game_data(soup):
    jsonld_games = get_jsonld_game_data(soup)
    html_data = get_html_metadata(soup)

    game_data = dict(jsonld_games[0]) if jsonld_games else {}

    for key, value in html_data.items():
        if not game_data.get(key):
            game_data[key] = value

    if not game_data.get("title"):
        tag = soup.find("h1") or soup.find("title")
        game_data["title"] = tag.get_text(" ", strip=True) if tag else ""

    game_data["title"] = clean_title(game_data["title"])

    developer = game_data.get("developer", "")
    if normalize(developer) in (
        "crazygames",
        "crazygamescom",
        "playgama",
        "playgamacom",
    ):
        game_data["developer"] = ""

    page_url = soup.__dict__.get("page_url", "")

    host = urlparse(page_url or game_data.get("url", "")).hostname or ""
    if host == "playgama.com" or host.endswith(".playgama.com"):
        game_data["description"] = get_playgama_description(soup)

    if is_crazygames(page_url or game_data.get("url", "")):
        game = get_crazygames_game(soup)
        if game:
            apply_crazygames_data(game_data, game)

    if not game_data.get("url"):
        game_data["url"] = page_url
    if game_data.get("image"):
        game_data["image"] = urljoin(page_url, game_data["image"])

    return game_data


def normalize(text):
    return "".join(c for c in str(text or "").lower() if c.isalnum())


def get_html_images(soup, page_url):
    """Return only images that belong to this game, the main cover first."""
    page_url = soup.__dict__.get("page_url") or page_url
    game = get_combined_game_data(soup)
    title = normalize(game.get("title"))
    images = []

    if game.get("image"):
        images.append(urljoin(page_url, game["image"]))

    if is_crazygames(page_url):
        square = crazygames_cover(get_crazygames_game(soup), "1x1")
        if square:
            images.append(square + "#icon")

    for img in soup.find_all("img"):
        alt = normalize(img.get("alt"))

        if not title or alt not in (title, title + "icon", title + "cover"):
            continue

        source = img.get("data-src") or img.get("data-lazy-src") or img.get("src")

        if not source and img.get("srcset"):
            source = img["srcset"].split()[0].rstrip(",")

        if not source or source.startswith("data:"):
            continue

        image_url = urljoin(page_url, source)

        if image_url not in images:
            images.append(image_url)

    return images


def select_game_images(images):
    images = [u for u in images if not urlparse(u).path.lower().endswith(".svg")]

    def is_icon(url):
        parsed = urlparse(url)
        return "icon" in parsed.path.lower() or parsed.fragment == "icon"

    icon = next((u for u in images if is_icon(u)), "")
    cover = next((u for u in images if not is_icon(u)), "")

    return {"icon": icon, "cover": cover}
