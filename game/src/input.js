// Keyboard + mouse input. WASD thrust/turn, drag to orbit the camera,
// click a site (raycast target set by main.js) to engage autopilot.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.dragDX = 0; this.dragDY = 0;
    this.clicked = null; // {x, y} in client pixels, consumed by main.js
    this._down = false;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.key === 'e' || e.key === 'E') this.keys.add('interact');
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.key === 'e' || e.key === 'E') this.keys.delete('interact');
    });
    canvas.addEventListener('pointerdown', (e) => { this._down = true; this._lx = e.clientX; this._ly = e.clientY; this._moved = 0; });
    addEventListener('pointermove', (e) => {
      if (!this._down) return;
      const dx = e.clientX - this._lx, dy = e.clientY - this._ly;
      this._lx = e.clientX; this._ly = e.clientY;
      this.dragDX += dx; this.dragDY += dy; this._moved += Math.abs(dx) + Math.abs(dy);
    });
    addEventListener('pointerup', (e) => {
      if (this._down && this._moved < 6) this.clicked = { x: e.clientX, y: e.clientY };
      this._down = false;
    });
  }
  get thrust() { return (this.keys.has('w') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('s') || this.keys.has('ArrowDown') ? 1 : 0); }
  get turn() { return (this.keys.has('a') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('d') || this.keys.has('ArrowRight') ? 1 : 0); }
  get brake() { return this.keys.has(' '); }
  takeInteract() { if (this.keys.has('interact')) { this.keys.delete('interact'); return true; } return false; }
  takeClick() { const c = this.clicked; this.clicked = null; return c; }
  takeDrag() { const d = { x: this.dragDX, y: this.dragDY }; this.dragDX = 0; this.dragDY = 0; return d; }
}
