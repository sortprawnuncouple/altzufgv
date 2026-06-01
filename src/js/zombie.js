import { dist } from "./utils.js";

// Типы мутантов. Чем дальше волна, тем чаще встречаются сильные.
export const ZOMBIE_TYPES = {
  walker: { hp: 50, speed: 55, radius: 14, damage: 8, color: "#6fae6f", score: 10 },
  runner: { hp: 35, speed: 115, radius: 12, damage: 6, color: "#c9d96f", score: 15 },
  brute:  { hp: 160, speed: 38, radius: 22, damage: 18, color: "#8a5a8a", score: 30 },
};

export class Zombie {
  constructor(x, y, type) {
    const t = ZOMBIE_TYPES[type];
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = t.radius;
    this.maxHp = t.hp;
    this.hp = t.hp;
    this.speed = t.speed;
    this.damage = t.damage;
    this.color = t.color;
    this.score = t.score;
    this.attackCooldown = 0;
    this.wiggle = Math.random() * Math.PI * 2; // лёгкое покачивание при ходьбе
    this.facing = 0;                            // куда повёрнут (на игрока)
  }

  isAlive() {
    return this.hp > 0;
  }

  update(dt, target) {
    this.wiggle += dt * 8;
    const d = dist(this.x, this.y, target.x, target.y);
    if (d > 0.5) {
      const dx = (target.x - this.x) / d;
      const dy = (target.y - this.y) / d;
      this.x += dx * this.speed * dt;
      this.y += dy * this.speed * dt;
      this.facing = Math.atan2(dy, dx);
    }
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
  }

  // Пытается укусить игрока, если близко. Возвращает урон или 0.
  tryAttack(target) {
    const d = dist(this.x, this.y, target.x, target.y);
    if (d <= this.radius + target.radius + 2 && this.attackCooldown <= 0) {
      this.attackCooldown = 0.8;
      return this.damage;
    }
    return 0;
  }
}
