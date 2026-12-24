const rows = document.getElementById("player-rows");
const status = document.getElementById("status");
const playerCount = document.getElementById("player-count");
const sortButtons = document.querySelectorAll("[data-sort]");

let players = [];
let sortKey = "elo";
let sortDirection = "desc";

function getInitials(nickname) {
    return String(nickname || "?").trim().slice(0, 2).toUpperCase();
}

function createPlayerIdentity(player) {
    const identity = document.createElement("div");
    identity.className = "player-identity";

    const nickname = String(player.nickname || "Unknown");
    const avatarUrl = typeof player.avatar === "string" ? player.avatar.trim() : "";

    if (avatarUrl) {
        const avatar = document.createElement("img");
        avatar.className = "player-avatar";
        avatar.src = avatarUrl;
        avatar.alt = "";
        avatar.loading = "lazy";
        avatar.referrerPolicy = "no-referrer";
        avatar.addEventListener("error", () => {
            const fallback = document.createElement("span");
            fallback.className = "avatar-fallback";
            fallback.textContent = getInitials(nickname);
            avatar.replaceWith(fallback);
        }, { once: true });
        identity.append(avatar);
    } else {
        const fallback = document.createElement("span");
        fallback.className = "avatar-fallback";
        fallback.textContent = getInitials(nickname);
        identity.append(fallback);
    }

    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = nickname;
    identity.append(name);

    return identity;
}

function formatStat(value, digits = 2) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(digits) : "—";
}

function renderPlayers() {
    const sortedPlayers = [...players].sort((a, b) => {
        if (["kd", "avg", "adr", "winrate"].includes(sortKey)) {
            const diff = Number(b.matches_on_season > 0) - Number(a.matches_on_season > 0);
            if (diff !== 0) return diff;
        }

        const first = Number(a[sortKey]) || 0;
        const second = Number(b[sortKey]) || 0;
        return sortDirection === "asc" ? first - second : second - first;
    });

    rows.replaceChildren();

    if (sortedPlayers.length === 0) {
        const row = rows.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 9;
        cell.className = "table-message";
        cell.textContent = "В stats.json пока нет игроков.";
        return;
    }

    sortedPlayers.forEach((player, index) => {
        const row = rows.insertRow();

        const rank = row.insertCell();
        rank.className = "rank-cell stat-value";
        rank.textContent = String(index + 1);

        const playerCell = row.insertCell();
        playerCell.className = "player-cell";
        playerCell.append(createPlayerIdentity(player));

        const levelCell = row.insertCell();
        const level = document.createElement("span");
        const levelNumber = Number(player.faceit_level);

        level.className = `level-value level-${levelNumber}`;
        level.textContent = player.faceit_level ?? "—";

        levelCell.append(level);

        const eloCell = row.insertCell();
        eloCell.className = "stat-value";
        eloCell.textContent = player.elo ?? "—";

        const played = Number(player.matches_on_season) > 0;

        for (const key of ["kd", "avg", "adr", "winrate"]) {
            const cell = row.insertCell();
            cell.className = "stat-value";
            cell.textContent = played ? formatStat(player[key], key === "avg" ? 0 : 2) : "—";
        }

        const winCell = row.insertCell();
        winCell.className = "stat-value";
        winCell.textContent = played && player.winrate != null ? `${player.winrate}%` : "—";

        const matchesCell = row.insertCell();
        matchesCell.className = "stat-value";
        matchesCell.textContent = player.matches_on_season ?? "—";
    });
}

function updateSortButtons() {
    sortButtons.forEach(button => {
        const active = button.dataset.sort === sortKey;
        button.classList.toggle("is-active", active);
        button.querySelector("span").textContent = active
            ? (sortDirection === "desc" ? "↓" : "↑")
            : "↕";
        button.setAttribute("aria-label", `Сортировать по ${button.dataset.sort}`);
    });
}

sortButtons.forEach(button => {
    button.addEventListener("click", () => {
        const nextKey = button.dataset.sort;

        if (sortKey === nextKey) {
            sortDirection = sortDirection === "desc" ? "asc" : "desc";
        } else {
            sortKey = nextKey;
            sortDirection = "desc";
        }

        updateSortButtons();
        renderPlayers();
    });
});

async function loadStats() {
    try {
        const response = await fetch("stats.json", { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        if (!data || !Array.isArray(data.players)) {
            throw new Error("Неверная структура stats.json: ожидался массив data.players");
        }

        players = data.players;
        playerCount.textContent = String(players.length);
        updateSortButtons();
        renderPlayers();
        status.textContent = data.updated
            ? `Обновлено: ${new Date(data.updated).toLocaleString("ru-RU")}`
            : "";
    } catch (error) {
        console.error("Не удалось загрузить FACEIT stats:", error);
        rows.replaceChildren();
        const row = rows.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 9;
        cell.className = "table-message";
        cell.textContent = "Не удалось загрузить статистику.";
        status.textContent = "Проверь, что stats.json находится рядом с faceit.html и имеет структуру { players: [...] }.";
    }
}

loadStats();