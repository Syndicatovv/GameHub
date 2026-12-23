import asyncio
import os

import httpx

api_key = os.getenv("LEETIFY_API_KEY")
if not api_key:
    raise ValueError("LEETIFY_API_KEY is not set")

steamID64 = "76561199074190429"
leetify_api_url = "https://api-public.cs-prod.leetify.com/v3/profile"


async def get_player_stats():
    async with httpx.AsyncClient() as client:
        response = await client.get(
            leetify_api_url,
            params={"steam64_id": steamID64},
            headers={"_leetify_key": api_key, "Accept": "application/json"},
        )

        response.raise_for_status()

        data = response.json()

        print("Status:", response.status_code)
        print("Response URL:", response.url)
        print("Response type:", type(data))

        return data


async def main():
    data = await get_player_stats()
    print(data)


asyncio.run(main())
