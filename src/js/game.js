import { clamp, dist, randRange, randInt, pick, chance } from "./utils.js";
import { Player } from "./player.js";
import { Zombie, ZOMBIE_TYPES } from "./zombie.js";
import { Bullet } from "./projectile.js";
import { Item } from "./item.js";

export const WORLD = { w: 1600, h: 1000 };
const TILE = 64;

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;          // объект с методами обновления интерфейса
    this.running = false;
    this.lastTime = 0;

    this.bullets = [];
    this.zombies = [];
    this.items = [];
    this.particles = [];

    this._loop = this._loop.bind(this);
  }

  reset(input) {
    this.input = input;
    this.player = new Player(WORLD.w / 2, WORLD.h / 2);
    this.bullets = [];
    this.zombies = [];
    this.items = [];
    this.particles = [];
    this.cam = { x: 0, y: 0 };

    this.wave = 0;
    this.score = 0;
    this.spawnQueue = 0;       // сколько зомби осталось заспавнить в этой волне
    this.spawnTimer = 0;
    this.waveBreak = 1.5;      // пауза перед первой волной
    this.muzzle = 0;           // вспышка выстрела

    this.ui.showToast("Найди оружие и патроны. Удачи, учёный.");
  }

  start() {
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
  }

  _loop(now) {
    if (!this.running) return;
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (dt > 0.05) dt = 0.05; // защита от больших скачков (вкладка свернута)

    this.update(dt);
    this.render();
    this.input.clearFrame();
    requestAnimationFrame(this._loop);
  }

  // ---------- ВОЛНЫ ----------
  startNextWave() {
    this.wave += 1;
    this.spawnQueue = 4 + this.wave * 2;
    this.spawnTimer = 0;
    this.ui.setWave(this.wave);
    this.ui.showToast(`Волна ${this.wave}`);
    // разбрасываем полезные вещи в начале волны
    this.dropItems();
  }

  dropItems() {
    const drops = [];
    drops.push("medkit");
    drops.push("ammo");
    if (chance(0.5)) drops.push("scrap");
    // оружие появляется на ранних волнах
    if (this.wave === 1) drops.push("shotgun");
    if (this.wave === 3) drops.push("rifle");
    if (this.wave > 3 && chance(0.3)) drops.push(pick(["shotgun", "rifle"]));

    for (const type of drops) {
      this.items.push(
        new Item(randRange(120, WORLD.w - 120), randRange(120, WORLD.h - 120), type)
      );
    }
  }

  spawnZombie() {
    // выбираем край мира за пределами видимости
    const edge = randInt(0, 3);
    let x, y;
    if (edge === 0) { x = randRange(0, WORLD.w); y = -30; }
    else if (edge === 1) { x = WORLD.w + 30; y = randRange(0, WORLD.h); }
    else if (edge === 2) { x = randRange(0, WORLD.w); y = WORLD.h + 30; }
    else { x = -30; y = randRange(0, WORLD.h); }

    // распределение типов зависит от волны
    let type = "walker";
    const r = Math.random();
    if (this.wave >= 2 && r < 0.3) type = "runner";
    if (this.wave >= 4 && r > 0.85) type = "brute";
    this.zombies.push(new Zombie(x, y, type));
  }

  // ---------- ОБНОВЛЕНИЕ ----------
  update(dt) {
    const p = this.player;
    if (!p.isAlive()) return;

    this.handleMovement(dt);
    this.aimAtMouse();
    this.handleActions(dt);
    p.update(dt);

    // спавн волн
    if (this.spawnQueue <= 0 && this.zombies.length === 0) {
      this.waveBreak -= dt;
      if (this.waveBreak <= 0) {
        this.startNextWave();
        this.waveBreak = 4;
      }
    } else if (this.spawnQueue > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnZombie();
        this.spawnQueue -= 1;
        this.spawnTimer = randRange(0.4, 1.1);
      }
    }

    // зомби
    for (const z of this.zombies) {
      z.update(dt, p);
      const dmg = z.tryAttack(p);
      if (dmg > 0) {
        p.takeDamage(dmg);
        this.ui.setHp(p.hp, p.maxHp);
        if (!p.isAlive()) this.onDeath();
      }
    }
    this.separateZombies();

    // пули
    for (const b of this.bullets) {
      b.update(dt);
      if (b.x < -20 || b.y < -20 || b.x > WORLD.w + 20 || b.y > WORLD.h + 20) {
        b.dead = true;
      }
    }
    this.resolveBulletHits();
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.zombies = this.zombies.filter((z) => z.isAlive());

    // частицы
    for (const part of this.particles) {
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (this.muzzle > 0) this.muzzle -= dt;

    // камера следует за игроком
    this.cam.x = clamp(p.x - this.canvas.width / 2, 0, WORLD.w - this.canvas.width);
    this.cam.y = clamp(p.y - this.canvas.height / 2, 0, WORLD.h - this.canvas.height);
  }

  handleMovement(dt) {
    const p = this.player;
    let dx = 0, dy = 0;
    if (this.input.isHeld("up")) dy -= 1;
    if (this.input.isHeld("down")) dy += 1;
    if (this.input.isHeld("left")) dx -= 1;
    if (this.input.isHeld("right")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
      p.x += dx * p.speed * dt;
      p.y += dy * p.speed * dt;
    }
    p.x = clamp(p.x, p.radius, WORLD.w - p.radius);
    p.y = clamp(p.y, p.radius, WORLD.h - p.radius);
  }

  // Прицел: учёный смотрит в сторону курсора мыши.
  aimAtMouse() {
    const p = this.player;
    const worldMx = this.cam.x + this.input.mouseX;
    const worldMy = this.cam.y + this.input.mouseY;
    p.facing = Math.atan2(worldMy - p.y, worldMx - p.x);
  }

  handleActions(dt) {
    const p = this.player;

    if (this.input.wasPressed("swap")) {
      if (p.swapWeapon()) {
        this.ui.setWeapon(p.weapon, p.ammo[p.weapon.id]);
        this.ui.showToast(`Оружие: ${p.weapon.name}`);
      }
    }

    if (this.input.wasPressed("reload")) {
      p.startReload();
    }

    if (this.input.wasPressed("pickup")) {
      this.tryPickup();
    }

    if ((this.input.isHeld("shoot") || this.input.mouseDown) && p.canShoot()) {
      this.shoot();
    }
  }

  shoot() {
    const p = this.player;
    const w = p.weapon;
    p.fireCooldown = w.fireDelay;

    for (let i = 0; i < w.pellets; i++) {
      const angle = p.facing + randRange(-w.spread, w.spread);
      const bx = p.x + Math.cos(p.facing) * (p.radius + 6);
      const by = p.y + Math.sin(p.facing) * (p.radius + 6);
      this.bullets.push(new Bullet(bx, by, angle, w.bulletSpeed, w.damage, w.color));
    }
    this.muzzle = 0.06;

    if (w.clip !== -1) {
      p.ammo[w.id] -= 1;
      this.ui.setWeapon(w, p.ammo[w.id]);
      if (p.ammo[w.id] <= 0) {
        this.ui.showToast("Пусто! Нажми R");
      }
    }
  }

  tryPickup() {
    const p = this.player;
    let best = null, bestD = 9999;
    for (const it of this.items) {
      if (it.taken) continue;
      const d = dist(p.x, p.y, it.x, it.y);
      if (d < 48 && d < bestD) { best = it; bestD = d; }
    }
    if (!best) return;
    best.taken = true;
    this.applyItem(best);
    this.items = this.items.filter((i) => !i.taken);
  }

  applyItem(item) {
    const p = this.player;
    switch (item.type) {
      case "medkit":
        p.heal(40);
        this.ui.setHp(p.hp, p.maxHp);
        this.ui.showToast("Аптечка: +40 здоровья");
        break;
      case "ammo": {
        const w = p.weapon;
        if (w.clip !== -1) p.ammo[w.id] = w.clip;
        this.ui.setWeapon(w, p.ammo[w.id]);
        this.ui.showToast("Патроны пополнены");
        break;
      }
      case "scrap":
        p.scrap += 1;
        this.ui.setScrap(p.scrap);
        this.ui.showToast("Подобран хлам");
        break;
      case "shotgun":
      case "rifle":
        p.giveWeapon(item.type);
        this.ui.setWeapon(p.weapon, p.ammo[p.weapon.id]);
        this.ui.showToast(`Новое оружие: ${p.weapon.name}`);
        break;
    }
  }

  resolveBulletHits() {
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const z of this.zombies) {
        if (!z.isAlive()) continue;
        if (dist(b.x, b.y, z.x, z.y) <= z.radius + b.radius) {
          z.hp -= b.damage;
          b.dead = true;
          this.spawnBlood(b.x, b.y, z.color);
          if (!z.isAlive()) {
            this.onZombieKilled(z);
          }
          break;
        }
      }
    }
  }

  onZombieKilled(z) {
    this.score += z.score;
    this.ui.setScore(this.score);
    // шанс выронить полезное
    if (chance(0.18)) {
      const drop = pick(["medkit", "ammo", "scrap", "scrap"]);
      this.items.push(new Item(z.x, z.y, drop));
    }
  }

  // мягко расталкиваем зомби, чтобы не слипались в одну точку
  separateZombies() {
    const zs = this.zombies;
    for (let i = 0; i < zs.length; i++) {
      for (let j = i + 1; j < zs.length; j++) {
        const a = zs[i], b = zs[j];
        const d = dist(a.x, a.y, b.x, b.y);
        const min = a.radius + b.radius;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = (a.x - b.x) / d;
          const ny = (a.y - b.y) / d;
          a.x += nx * push; a.y += ny * push;
          b.x -= nx * push; b.y -= ny * push;
        }
      }
    }
  }

  spawnBlood(x, y, color) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x, y,
        vx: randRange(-80, 80),
        vy: randRange(-80, 80),
        life: randRange(0.2, 0.45),
        color,
      });
    }
  }

  onDeath() {
    this.stop();
    this.ui.onGameOver(this.wave, this.score);
  }

  // ---------- ОТРИСОВКА ----------
  render() {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-this.cam.x, -this.cam.y);

    this.drawFloor();
    this.drawItems();
    this.drawZombies();
    this.drawParticles();
    this.drawBullets();
    this.drawPlayer();

    ctx.restore();

    this.drawVignette();
    if (this.player.hurtFlash > 0) this.drawHurtFlash();
  }

  drawFloor() {
    const ctx = this.ctx;
    // фон
    ctx.fillStyle = "#11171d";
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);

    // плитка лаборатории
    ctx.strokeStyle = "#1a232b";
    ctx.lineWidth = 2;
    for (let x = 0; x <= WORLD.w; x += TILE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.h); ctx.stroke();
    }
    for (let y = 0; y <= WORLD.h; y += TILE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.w, y); ctx.stroke();
    }

    // стены по краю
    ctx.strokeStyle = "#2b3942";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, WORLD.w - 8, WORLD.h - 8);
  }

  drawItems() {
    const ctx = this.ctx;
    for (const it of this.items) {
      it.bob += 0.05;
      const oy = Math.sin(it.bob) * 3;
      const def = it.def;
      ctx.save();
      ctx.translate(it.x, it.y + oy);
      // свечение
      ctx.fillStyle = def.color;
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(0, 0, it.radius + 8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      // коробка
      ctx.fillStyle = def.color;
      ctx.fillRect(-it.radius, -it.radius, it.radius * 2, it.radius * 2);
      ctx.fillStyle = "#0a0e12";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.glyph, 0, 1);
      ctx.restore();
    }
  }

  drawZombies() {
    const ctx = this.ctx;
    for (const z of this.zombies) {
      const wob = Math.sin(z.wiggle) * 2;
      const r = z.radius;
      const swing = Math.sin(z.wiggle) * 0.18; // покачивание рук при ходьбе
      ctx.save();
      ctx.translate(z.x, z.y + wob);
      ctx.rotate(z.facing); // +x = вперёд, на игрока

      // тело
      ctx.fillStyle = z.color;
      ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
      // тёмное пятно (гниль)
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath(); ctx.ellipse(-r * 0.1, r * 0.2, r * 0.55, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();

      // руки тянутся вперёд
      ctx.strokeStyle = z.color;
      ctx.lineCap = "round";
      ctx.lineWidth = r * 0.34;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.1, side * r * 0.5);
        ctx.lineTo(r * 1.3, side * r * (0.3 + swing));
        ctx.stroke();
      }

      // голова
      ctx.fillStyle = z.color;
      ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
      // глаза смотрят вперёд
      ctx.fillStyle = "#ff3b3b";
      ctx.beginPath(); ctx.arc(r * 0.8, -r * 0.18, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.8, r * 0.18, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // полоска здоровья
      if (z.hp < z.maxHp) {
        const w = z.radius * 2;
        ctx.fillStyle = "#000";
        ctx.fillRect(z.x - w / 2, z.y - z.radius - 10, w, 4);
        ctx.fillStyle = "#ff4d4d";
        ctx.fillRect(z.x - w / 2, z.y - z.radius - 10, w * (z.hp / z.maxHp), 4);
      }
    }
  }

  drawParticles() {
    const ctx = this.ctx;
    for (const part of this.particles) {
      ctx.globalAlpha = Math.max(0, part.life * 2);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - 2, part.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  drawBullets() {
    const ctx = this.ctx;
    for (const b of this.bullets) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.012, b.y - b.vy * 0.012);
      ctx.stroke();
    }
  }

  drawPlayer() {
    const ctx = this.ctx;
    const p = this.player;
    const r = p.radius;
    ctx.save();
    ctx.translate(p.x, p.y);

    // тень
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(0, r * 0.7, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.rotate(p.facing); // +x = вперёд, на курсор

    // тело — халат учёного
    ctx.fillStyle = "#e7eef2";
    ctx.beginPath(); ctx.ellipse(-r * 0.05, 0, r * 0.95, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    // полоска халата
    ctx.strokeStyle = "#b8c6cf";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.5); ctx.lineTo(-r * 0.25, r * 0.5); ctx.stroke();

    // руки (рукава) держат оружие — тянутся к стволу
    ctx.strokeStyle = "#e7eef2";
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.32;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, side * r * 0.5);
      ctx.lineTo(r * 0.95, side * r * 0.16);
      ctx.stroke();
    }

    // оружие в руках
    ctx.fillStyle = "#2c343b";
    ctx.fillRect(r * 0.7, -3, 18, 6);
    ctx.fillStyle = p.weapon.color;
    ctx.fillRect(r * 0.7 + 16, -2.5, 5, 5);

    // голова
    ctx.fillStyle = "#caa07a";
    ctx.beginPath(); ctx.arc(r * 0.15, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    // защитные очки
    ctx.fillStyle = "#7adfff";
    ctx.beginPath(); ctx.arc(r * 0.35, -r * 0.18, r * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.35, r * 0.18, r * 0.13, 0, Math.PI * 2); ctx.fill();

    // вспышка выстрела
    if (this.muzzle > 0) {
      ctx.fillStyle = "rgba(255,230,120,0.9)";
      ctx.beginPath(); ctx.arc(r * 0.7 + 24, 0, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawVignette() {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    const g = ctx.createRadialGradient(
      width / 2, height / 2, height * 0.35,
      width / 2, height / 2, height * 0.8
    );
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.6)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  drawHurtFlash() {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(255,0,0,${this.player.hurtFlash * 0.8})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
