import asyncio
import json
import os
from datetime import datetime

import httpx

api_key = os.getenv("FACEIT_API_KEY")
if not api_key:
    raise ValueError("FACEIT_API_KEY is not set")

faceit_api_url = "https://open.faceit.com/data/v4"

SEASON_START = "2026-12-09T13:00:00+01:00"
season_start = int(datetime.fromisoformat(SEASON_START).timestamp() * 1000)


def get_players():
    with open("players.json", "r", encoding="utf-8") as file:
        data = json.load(file)
        return data["players"]


players = get_players()


async def get_player_stats(steam_id):
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{faceit_api_url}/players",
            params={"game_player_id": steam_id, "game": "cs2"},
            headers={
                "Authorization": f"Bearer {api_key}",
            },
        )

        response.raise_for_status()

        data = response.json()

        return data


async def get_player_matches_stats(player_id):
    limit = 100
    offset = 0
    all_matches = []

    async with httpx.AsyncClient() as client:
        while True:
            response = await client.get(
                f"{faceit_api_url}/players/{player_id}/games/cs2/stats",
                params={
                    "from": season_start,
                    "limit": limit,
                    "offset": offset,
                },
                headers={
                    "Authorization": f"Bearer {api_key}",
                },
            )

            response.raise_for_status()
            data_matches = response.json()

            items = data_matches["items"]
            all_matches.extend(items)

            if len(items) < limit:
                break

            offset += limit

        return all_matches


def calculate_season_stats(all_matches):
    kills: int = 0
    deaths: int = 0
    damage: int = 0
    rounds: int = 0

    match_adrs = []

    for match in all_matches:
        kills += int(match["stats"]["Kills"])
        deaths += int(match["stats"]["Deaths"])
        damage += int(match["stats"]["Damage"])
        rounds += int(match["stats"]["Rounds"])
        match_adrs.append(float(match["stats"]["ADR"]))

    print(
        "Average match ADR:",
        round(sum(match_adrs) / len(match_adrs), 2) if match_adrs else 0,
    )

    print("Weighted ADR:", round(damage / rounds, 2) if rounds != 0 else 0)

    print()

    kd: float = kills / deaths if deaths != 0 else 0
    avg: int = round(kills / len(all_matches)) if all_matches else 0
    adr: float = damage / rounds if rounds != 0 else 0

    wins = sum(int(m["stats"]["Result"]) for m in all_matches)
    winrate = wins / len(all_matches) * 100 if all_matches else 0

    season_stats = {
        "kd": round(kd, 2),
        "avg": avg,
        "adr": round(adr, 2),
        "winrate": round(winrate),
    }

    return season_stats


async def main():
    all_players = []
    for player in players:
        data = await get_player_stats(player["steam_id"])
        data_matches = await get_player_matches_stats(data["player_id"])
        season_stats = calculate_season_stats(data_matches)
        player_data = {
            "nickname": player.get("name") or data["nickname"],
            "winrate": season_stats["winrate"],
            "avatar": data["avatar"],
            "faceit_level": data["games"]["cs2"]["skill_level"],
            "elo": data["games"]["cs2"]["faceit_elo"],
            "matches_on_season": len(data_matches),
            "kd": season_stats["kd"],
            "avg": season_stats["avg"],
            "adr": season_stats["adr"],
        }
        all_players.append(player_data)
    save_stats(all_players)


def save_stats(player_list: list[dict]):
    with open("stats.json", "w", encoding="utf-8") as file:
        updated = datetime.now().astimezone().isoformat(timespec="minutes")
        json.dump(
            {"updated": updated, "players": player_list},
            file,
            indent=4,
            ensure_ascii=False,
        )


if __name__ == "__main__":
    asyncio.run(main())
