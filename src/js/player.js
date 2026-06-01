import { clamp } from "./utils.js";
import { WEAPONS, getWeapon } from "./weapons.js";

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.speed = 190;          // пикселей в секунду
    this.maxHp = 100;
    this.hp = 100;
    this.facing = -Math.PI / 2; // куда смотрит (вверх по старту)

    // Инвентарь: с какими оружиями игрок начинает.
    this.owned = ["pistol"];
    this.weaponIndex = 0;
    this.ammo = {};            // патроны в обойме по id оружия
    for (const w of WEAPONS) {
      this.ammo[w.id] = w.clip; // -1 = бесконечно
    }

    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.scrap = 0;
    this.hurtFlash = 0;        // для красной вспышки при уроне
  }

  get weapon() {
    return getWeapon(this.owned[this.weaponIndex]);
  }

  giveWeapon(id) {
    if (!this.owned.includes(id)) {
      this.owned.push(id);
    }
    const w = getWeapon(id);
    // выдаём полную обойму
    this.ammo[id] = w.clip;
    // сразу переключаемся на новое оружие
    this.weaponIndex = this.owned.indexOf(id);
  }

  swapWeapon() {
    if (this.owned.length < 2) return false;
    this.weaponIndex = (this.weaponIndex + 1) % this.owned.length;
    this.reloadTimer = 0;
    return true;
  }

  heal(amount) {
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
  }

  takeDamage(amount) {
    this.hp = clamp(this.hp - amount, 0, this.maxHp);
    this.hurtFlash = 0.25;
  }

  isAlive() {
    return this.hp > 0;
  }

  canShoot() {
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return false;
    const clip = this.ammo[this.weapon.id];
    return clip === -1 || clip > 0;
  }

  startReload() {
    const w = this.weapon;
    if (w.clip === -1) return;                 // пистолет не перезаряжают
    if (this.ammo[w.id] >= w.clip) return;     // уже полная
    if (this.reloadTimer > 0) return;
    this.reloadTimer = w.reloadTime;
  }

  update(dt) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.ammo[this.weapon.id] = this.weapon.clip;
      }
    }
  }
}
