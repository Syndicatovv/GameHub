const gameUrl = document.getElementById("game-url");
const importButton = document.getElementById("import-button");

const gameTitle = document.getElementById("game-title");
const gameDeveloper = document.getElementById("game-developer");
const gameDescription = document.getElementById("game-description");
const gameGenre = document.getElementById("game-genre");
const gamePlatform = document.getElementById("game-platform");
const gameIcon = document.getElementById("game-icon");
const gameCover = document.getElementById("game-cover");
const gameLink = document.getElementById("game-link");

const previewCover = document.getElementById("preview-cover");
const previewIcon = document.getElementById("preview-icon");
const previewTitle = document.getElementById("preview-title");
const previewDeveloper = document.getElementById("preview-developer");

const coverPlaceholder = document.getElementById("cover-placeholder");
const iconPlaceholder = document.getElementById("icon-placeholder");

const addGameButton = document.getElementById("add-game-button");

function updatePreview() {
    previewTitle.textContent = gameTitle.value.trim() || "Game Title";
    previewDeveloper.textContent = gameDeveloper.value.trim() || "Developer";

    const coverUrl = gameCover.value.trim();
    const iconUrl = gameIcon.value.trim();

    if (coverUrl) {
        previewCover.src = coverUrl;
    } else {
        previewCover.removeAttribute("src");
        previewCover.style.display = "none";
        coverPlaceholder.style.display = "flex";
    }

    if (iconUrl) {
        previewIcon.src = iconUrl;
    } else {
        previewIcon.removeAttribute("src");
        previewIcon.style.display = "none";
        iconPlaceholder.style.display = "flex";
    }
}

previewCover.addEventListener("load", () => {
    previewCover.style.display = "block";
    coverPlaceholder.style.display = "none";
});

previewCover.addEventListener("error", () => {
    previewCover.style.display = "none";
    coverPlaceholder.style.display = "flex";
});

previewIcon.addEventListener("load", () => {
    previewIcon.style.display = "block";
    iconPlaceholder.style.display = "none";
});

previewIcon.addEventListener("error", () => {
    previewIcon.style.display = "none";
    iconPlaceholder.style.display = "flex";
});

importButton.addEventListener("click", async () => {
    const url = gameUrl.value.trim();

    if (!url) {
        alert("Enter a game website URL");
        return;
    }

    importButton.disabled = true;
    importButton.textContent = "IMPORTING...";

    try {
        const response = await fetch("http://127.0.0.1:5000/import-game", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ url })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Import failed");
        }

        gameTitle.value = data.title || "";
        gameDescription.value = data.description || "";
        gameCover.value = data.image || "";
        gameIcon.value = data.icon || "";
        gameDeveloper.value = data.developer || "";
        gameLink.value = data.url || "";
        gameGenre.value = data.genre || "";
        gamePlatform.value = data.platform || "";

        updatePreview();

        console.log("Imported game:", data);
        alert("Game data imported!");

    } catch (error) {
        console.error("Import error:", error);
        alert(error.message);

    } finally {
        importButton.disabled = false;
        importButton.textContent = "IMPORT DATA";
    }
});

gameTitle.addEventListener("input", updatePreview);
gameDeveloper.addEventListener("input", updatePreview);
gameCover.addEventListener("input", updatePreview);
gameIcon.addEventListener("input", updatePreview);

updatePreview();

addGameButton.addEventListener("click", async () => {
    const title = gameTitle.value.trim();
    const url = gameLink.value.trim();

    if (!title) {
        alert("Game title is required");
        gameTitle.focus();
        return;
    }

    if (!url) {
        alert("Game URL is required");
        gameLink.focus();
        return;
    }

    const gameId = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const game = {
        id: `${gameId}-${Date.now()}`,
        title: title,
        developer: gameDeveloper.value.trim(),
        description: gameDescription.value.trim(),
        genre: gameGenre.value.trim(),
        platform: gamePlatform.value.trim(),
        iconText: title
            .split(/\s+/)
            .map(word => word[0])
            .join("")
            .slice(0, 2)
            .toUpperCase(),
        iconUrl: gameIcon.value.trim(),
        coverUrl: gameCover.value.trim(),
        gameUrl: url
    };

    try {
        const response = await fetch("http://127.0.0.1:5000/add-game", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(game)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Failed to add game");
        }

        alert("Game added successfully!");

    } catch (error) {
        console.error("Add game error:", error);
        alert(error.message);
    }
});
