// Очищает данные игры перед вставкой на страницу через innerHTML
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Разрешены только ссылки http и https
function safeUrl(value) {
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) ? escapeHtml(url.href) : "";
    } catch {
        return "";
    }
}

function safeGame(game) {
    if (!game) return null;

    const clean = {};

    for (const [key, value] of Object.entries(game)) {
        clean[key] = escapeHtml(value);
    }

    clean.id = String(game.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
    clean.rawTitle = String(game.title ?? "");

    for (const key of ["gameUrl", "iconUrl", "coverUrl"]) {
        clean[key] = safeUrl(game[key]);
    }

    return clean;
}
