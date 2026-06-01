import { Game } from "./game.js";
import { Input } from "./input.js";

const canvas = document.getElementById("game");
const startScreen = document.getElementById("start-screen");
const gameoverScreen = document.getElementById("gameover-screen");
const hud = document.getElementById("hud");
const toastEl = document.getElementById("toast");

const el = {
  hp: document.getElementById("hp-fill"),
  weaponName: document.getElementById("weapon-name"),
  ammo: document.getElementById("ammo"),
  wave: document.getElementById("wave"),
  score: document.getElementById("score"),
  scrap: document.getElementById("scrap"),
  finalStats: document.getElementById("final-stats"),
};

let toastTimer = null;

// Интерфейс, который игра вызывает для обновления HUD.
const ui = {
  setHp(hp, max) {
    el.hp.style.width = `${(hp / max) * 100}%`;
  },
  setWeapon(weapon, ammo) {
    el.weaponName.textContent = weapon.name;
    el.ammo.textContent = weapon.clip === -1 ? "∞" : `${ammo}/${weapon.clip}`;
  },
  setWave(n) {
    el.wave.textContent = n;
  },
  setScore(n) {
    el.score.textContent = n;
  },
  setScrap(n) {
    el.scrap.textContent = n;
  },
  showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 1800);
  },
  onGameOver(wave, score) {
    el.finalStats.textContent = `Дошёл до волны ${wave} • очков: ${score}`;
    gameoverScreen.classList.remove("hidden");
  },
};

const input = new Input();
input.attachMouse(canvas);
const game = new Game(canvas, ui);

function beginGame() {
  startScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");
  hud.classList.remove("hidden");

  game.reset(input);
  ui.setHp(game.player.hp, game.player.maxHp);
  ui.setWeapon(game.player.weapon, game.player.ammo[game.player.weapon.id]);
  ui.setWave(0);
  ui.setScore(0);
  ui.setScrap(0);
  game.start();
}

document.getElementById("start-btn").addEventListener("click", beginGame);
document.getElementById("restart-btn").addEventListener("click", beginGame);
