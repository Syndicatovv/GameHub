const gameList = document.getElementById("game-list");
const libraryGrid = document.getElementById("library-grid");
const gameSearch = document.getElementById("game-search");
const gameSort = document.getElementById("game-sort");

let games = [];

function firstSentence(text = "") {
    const clean = text.trim();
    const match = clean.match(/^[\s\S]*?[.!?…](?=\s|$)/);
    return match ? match[0] : clean;
}

function renderGames() {

    gameList.innerHTML = games.map(game => `
        <div class="game-item" data-game-id="${game.id}" onclick="scrollToGame('${game.id}')">
            <div class="game-icon">
                ${game.iconUrl
                    ? `<img src="${game.iconUrl}" alt="">`
                    : `<span>${game.iconText}</span>`
                }
            </div>

            <span>${game.title}</span>
        </div>
    `).join("");

    const searchQuery = gameSearch.value.toLowerCase().trim();

    const filteredGames = games.filter(game =>
        game.title.toLowerCase().includes(searchQuery)
    );

    const sortOrder = gameSort.value;

    if (sortOrder === "asc") {
        filteredGames.sort((a, b) =>
            a.title.localeCompare(b.title)
        );
    }

    if (sortOrder === "desc") {
        filteredGames.sort((a, b) =>
            b.title.localeCompare(a.title)
        );
    }

    if (filteredGames.length === 0) {
        libraryGrid.innerHTML = `
            <div class="no-games">
                <h3>No games found</h3>
                <p>Try searching with a different name.</p>
            </div>
        `;
    } else {
        libraryGrid.innerHTML = filteredGames.map(game => `
            <article class="library-card" id="${game.id}" onclick="openGame('${game.id}')">

                <div class="game-cover">
                    ${game.coverUrl
                        ? `<img src="${game.coverUrl}" alt="${game.title}" loading="lazy">`
                        : `<div class="game-cover-placeholder">GAME COVER</div>`
                    }
                </div>

                <div class="game-info">
                    <h3>${game.title}</h3>
                    <p class="game-developer">${game.developer}</p>
                    <p class="game-description">${firstSentence(game.description)}</p>

                    <div class="game-tags">
                        <span>${game.genre}</span>
                        <span>${game.platform}</span>
                    </div>
                </div>

            </article>
        `).join("");
    }
}

gameSearch.addEventListener("input", renderGames);
gameSort.addEventListener("change", renderGames);

let highlightTimeout;

function scrollToGame(gameId) {
    const card = document.getElementById(gameId);

    if (!card) return;

    document.querySelectorAll(".game-highlight").forEach(element => {
        element.classList.remove("game-highlight");
    });

    document.querySelectorAll(".game-item").forEach(element => {
        element.classList.remove("active");
    });

    clearTimeout(highlightTimeout);

    const selectedItem = document.querySelector(
        `.game-item[data-game-id="${gameId}"]`
    );

    selectedItem?.classList.add("active");

    card.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    card.classList.add("game-highlight");

    highlightTimeout = setTimeout(() => {
        card.classList.remove("game-highlight");
    }, 1000);
}

function openGame(gameId) {
    window.location.href = `game.html?id=${gameId}`;
}

async function loadGames() {
    try {
        const response = await fetch("data/games.json");

        if (!response.ok) {
            throw new Error("Failed to load games");
        }

        games = (await response.json()).map(safeGame);

        renderGames();

        libraryGrid.querySelectorAll(".library-card").forEach((card, index) => {
            card.animate(
                [
                    { opacity: 0, transform: "translateY(12px)" },
                    { opacity: 1, transform: "none" }
                ],
                { duration: 400, delay: index * 80, easing: "ease-out", fill: "backwards" }
            );
        });

    } catch (error) {
        console.error("Error loading games:", error);
    }
}

loadGames();
