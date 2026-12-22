
const gameDetails = document.getElementById("game-details");

let game = null;

const params = new URLSearchParams(window.location.search);
const gameId = params.get("id");

function renderGameDetails() {
    if (!game) {
        gameDetails.innerHTML = `
            <div class="game-not-found">
                <h2>Game not found</h2>
                <p>The requested game does not exist in your library.</p>
                <a href="index.html" class="back-button">BACK TO LIBRARY</a>
            </div>
        `;
        return;
    }

    document.title = `${game.title} | Game Hub`;


    gameDetails.innerHTML = `
        <div class="details-hero">
            <div class="details-cover">
                ${game.coverUrl
                    ? `<img src="${game.coverUrl}" alt="${game.title}">`
                    : `<div class="game-cover-placeholder">GAME COVER</div>`
                }
            </div>

            <div class="details-heading">
                <p class="details-developer">${game.developer}</p>
                <h2>${game.title}</h2>

                <div class="game-tags">
                    <span>${game.genre}</span>
                    <span>${game.platform}</span>
                </div>

                ${game.gameUrl
                    ? `<a href="${game.gameUrl}" class="play-button" target="_blank" rel="noopener noreferrer">PLAY GAME</a>`
                    : `<p class="game-unavailable">Game link is not available yet.</p>`
                }
            </div>
        </div>

        <section class="details-description-section">
            <h3>ABOUT THE GAME</h3>
            <p class="details-description">${game.description}</p>
        </section>
    `;

}

async function loadGame() {
    try {
        const response = await fetch("games.json");

        if (!response.ok) {
            throw new Error("Failed to load games");
        }

        const games = await response.json();

        game = games.find(item => item.id === gameId);

        renderGameDetails();

    } catch (error) {
        console.error("Error loading games:", error);

        gameDetails.innerHTML = `
            <div class="game-not-found">
                <h2>Error loading game</h2>
                <p>Could not load the game catalog.</p>
                <a href="index.html" class="back-button">BACK TO LIBRARY</a>
            </div>
        `;
    }
}

loadGame();
