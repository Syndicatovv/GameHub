const music = new Audio("MI6A.mp3");
music.loop = true;
music.volume = 0.2;

const musicButton = document.createElement("button");
musicButton.id = "music-button";
musicButton.textContent = "♪ MI6A";
document.querySelector(".header h1").after(musicButton);

musicButton.addEventListener("click", () => {
    if (music.paused) music.play();
    else music.pause();
});

music.addEventListener("play", () => musicButton.textContent = "♪ Пауза (не смей даже)");
music.addEventListener("pause", () => musicButton.textContent = "♪ MI6A");

music.play().catch(() => {
    document.addEventListener("click", event => {
        if (event.target !== musicButton) music.play();
    }, { once: true });
});