const music = new Audio("assets/audio/MI6A.mp3");
music.loop = true;
music.volume = 0.05;
const isMainPage = /(\/|index\.html)$/.test(location.pathname);
const isReload = performance.getEntriesByType("navigation")[0]?.type === "reload";

music.currentTime = isMainPage && isReload
    ? 0
    : Number(sessionStorage.getItem("musicTime")) || 0;

const musicButton = document.createElement("button");
musicButton.id = "music-button";
musicButton.textContent = "♪ MI6A";
document.querySelector(".header h1").after(musicButton);

music.addEventListener("play", () => musicButton.textContent = "♪ Пауза (не смей даже)");
music.addEventListener("pause", () => musicButton.textContent = "♪ MI6A");

musicButton.addEventListener("click", () => {
    if (music.paused) {
        sessionStorage.removeItem("musicOff");
        music.play();
    } else {
        sessionStorage.setItem("musicOff", "1");
        music.pause();
    }
});

// Запоминаем место перед уходом со страницы
window.addEventListener("pagehide", () => {
    sessionStorage.setItem("musicTime", music.currentTime);
});

// Если музыку не выключали, продолжаем
if (!sessionStorage.getItem("musicOff")) {
    music.play().catch(() => {
        document.addEventListener("click", event => {
            if (event.target !== musicButton && !sessionStorage.getItem("musicOff")) {
                music.play();
            }
        }, { once: true });
    });
}