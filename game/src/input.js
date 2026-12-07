// BACKYARD DERBY — Sunday Cup: keyboard and mouse.
// One clear job: turn raw events into held keys, fresh presses and clicks.
export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function keyOf(e) {
    // Single characters fold to lower case; named keys ('ArrowUp', ' ') pass through.
    return e.key.toLowerCase();
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!down.has(k)) pressed.add(k);
    down.add(k);
  });
  window.addEventListener('keyup', (e) => {
    down.delete(keyOf(e));
  });
  window.addEventListener('blur', () => {
    down.clear();
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    mouse.clicked = true;
  });

  return {
    mouse,
    /** True while the key is held. */
    isDown(k) {
      return down.has(k.toLowerCase());
    },
    /** True once, on the frame the key went down. */
    wasPressed(k) {
      return pressed.has(k.toLowerCase());
    },
    /** Clear the fresh-press set at the end of a frame. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
