// Merapi Kickoff — keyboard and mouse input.
// Keys are read as a held set; pass and shoot are edges (true only on the frame
// the key went down), so one press is one pass, never a held-down spray.
const MOVE_KEYS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};

export function createInput() {
  const held = new Set();
  let passEdge = false;
  let shootEdge = false;
  let clickPoint = null;

  function onKeyDown(e) {
    if (e.code === 'Space' || e.code === 'KeyZ') { passEdge = true; e.preventDefault(); }
    if (e.code === 'KeyX' || e.code === 'KeyJ') { shootEdge = true; e.preventDefault(); }
    held.add(e.code);
    if (MOVE_KEYS[e.code]) e.preventDefault();
  }
  function onKeyUp(e) { held.delete(e.code); }
  function onMouseDown(e) {
    const rect = e.target.getBoundingClientRect();
    clickPoint = {
      x: (e.clientX - rect.left) * (1280 / rect.width),
      y: (e.clientY - rect.top) * (720 / rect.height),
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  return {
    attachCanvas(canvas) {
      canvas.addEventListener('mousedown', onMouseDown);
    },
    // Read this frame's input and clear the edges. `click` is the canvas point
    // of the last mouse press, or null when the player did not click.
    poll() {
      let mx = 0;
      let my = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) { mx += dir.x; my += dir.y; }
      }
      const out = {
        move: (mx !== 0 || my !== 0) ? { x: mx, y: my } : null,
        pass: passEdge,
        shoot: shootEdge,
        sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
        click: clickPoint,
      };
      passEdge = false;
      shootEdge = false;
      clickPoint = null;
      return out;
    },
    isDown(code) { return held.has(code); },
  };
}
