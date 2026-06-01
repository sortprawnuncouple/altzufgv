// Управление одной рукой: только левая часть клавиатуры.
// W A S D — движение, Пробел — стрелять, E — подобрать, Q — сменить оружие, R — перезарядка.

const KEY_MAP = {
  KeyW: "up",
  KeyA: "left",
  KeyS: "down",
  KeyD: "right",
  Space: "shoot",
  KeyE: "pickup",
  KeyQ: "swap",
  KeyR: "reload",
};

export class Input {
  constructor() {
    this.held = new Set();      // действия, которые держат прямо сейчас
    this.pressed = new Set();   // действия, нажатые в этом кадре (одно срабатывание)

    window.addEventListener("keydown", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      // не даём странице прокручиваться пробелом
      e.preventDefault();
      if (!this.held.has(action)) this.pressed.add(action);
      this.held.add(action);
    });

    window.addEventListener("keyup", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      this.held.delete(action);
    });
  }

  isHeld(action) {
    return this.held.has(action);
  }

  // Возвращает true один раз за нажатие.
  wasPressed(action) {
    return this.pressed.has(action);
  }

  // Вызывать в конце каждого кадра.
  clearFrame() {
    this.pressed.clear();
  }
}
