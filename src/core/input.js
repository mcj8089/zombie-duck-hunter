/**
 * 输入
 * ------------------------------------------------------------------
 * 桌面：WASD / 方向键移动准星，空格开枪（还原原作操作）；
 * 手机：拖动屏幕直接瞄准，右下角「开火」按钮射击。
 * 同时支持鼠标直接瞄准 + 左键开火（额外便利，不影响键盘玩法）。
 */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.pointer = { x: 0, y: 0, active: false, down: false, dragging: false };
    this.touchMode = false;
    /** 当前瞄准方式：key（键盘）/ pointer（鼠标或触屏） */
    this.aimMode = "key";
    this.shootQueued = false;
    this._view = { scale: 1, offsetX: 0, offsetY: 0 };
    this._bind();
  }

  setView(scale, offsetX, offsetY) {
    this._view.scale = scale;
    this._view.offsetX = offsetX;
    this._view.offsetY = offsetY;
  }

  /** 屏幕坐标 -> 设计坐标（1920x1080） */
  toDesign(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this._view.offsetX) / this._view.scale;
    const y = (clientY - rect.top - this._view.offsetY) / this._view.scale;
    return { x, y };
  }

  _bind() {
    window.addEventListener(
      "keydown",
      (e) => {
        const k = e.key;
        if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();
        if (!this.keys.has(k)) this.justPressed.add(k);
        this.keys.add(k);
        if (k === " ") this.shootQueued = true;
        // 一旦用键盘瞄准，就交还控制权（避免鼠标停在原地把准星拽住）
        if (["a", "A", "d", "D", "w", "W", "s", "S", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) {
          this.aimMode = "key";
        }
      },
      { passive: false }
    );
    window.addEventListener("keyup", (e) => this.keys.delete(e.key));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.shootQueued = false;
    });

    const down = (e) => {
      const p = this.toDesign(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.active = true;
      this.pointer.down = true;
      this.pointer.dragging = true;
      this.aimMode = "pointer";
      if (e.pointerType === "touch") {
        this.touchMode = true;
      } else {
        // 鼠标左键直接开火（触屏走右下角「开火」按钮，避免拖拽误触）
        this.touchMode = false;
        this.shootQueued = true;
      }
    };
    const move = (e) => {
      const p = this.toDesign(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.active = true;
      if (e.pointerType === "mouse") {
        this.touchMode = false;
        // 鼠标移动即接管瞄准（自由跟随，不需要按住）
        this.aimMode = "pointer";
      } else {
        this.touchMode = true;
        this.aimMode = "pointer";
      }
    };
    const up = () => {
      this.pointer.down = false;
      this.pointer.dragging = false;
    };

    this.canvas.addEventListener("pointerdown", down);
    this.canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    this.canvas.addEventListener("pointerleave", () => {
      if (!this.touchMode) this.pointer.active = false;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  /** 键盘方向（-1..1） */
  axis() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has("a") || k.has("A") || k.has("ArrowLeft")) x -= 1;
    if (k.has("d") || k.has("D") || k.has("ArrowRight")) x += 1;
    if (k.has("w") || k.has("W") || k.has("ArrowUp")) y -= 1;
    if (k.has("s") || k.has("S") || k.has("ArrowDown")) y += 1;
    if (x && y) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  consumeShoot() {
    const s = this.shootQueued;
    this.shootQueued = false;
    return s;
  }

  /** 每帧末清掉「刚按下」的状态 */
  endFrame() {
    this.justPressed.clear();
  }

  pressed(key) {
    return this.justPressed.has(key);
  }
}

export default Input;
