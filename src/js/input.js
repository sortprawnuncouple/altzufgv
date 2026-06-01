// Управление: WASD — движение, мышь — прицел, ЛКМ или Пробел — стрелять,
// E — подобрать, Q — сменить оружие, R — перезарядка.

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

    // Мышь: позиция в пикселях канваса + нажата ли левая кнопка.
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;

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

  // Привязываем мышь к канвасу: пересчитываем координаты с учётом масштаба CSS.
  attachMouse(canvas) {
    const toCanvas = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
      this.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    };

    canvas.addEventListener("mousemove", toCanvas);
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) {
        toCanvas(e);
        this.mouseDown = true;
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    // не показываем контекстное меню по правому клику на игре
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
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
