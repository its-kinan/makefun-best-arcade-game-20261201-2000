// Starforge Salvage — keyboard and mouse input.
// Arrow keys / A,D steer the skiff, Space fires the pulse, P pauses,
// M mutes, R restarts from the game-over screen, Enter starts.
// The state is edge-triggered for actions (pressedThisTick) and level
// triggered for steering, so a held key keeps the ship moving.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const pointer = { x: null, y: null, active: false, clicked: false };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const k = keyName(event);
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    pointer.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    pointer.active = true;
    pointer.clicked = true;
  });

  return {
    // -1 left, +1 right, 0 still.
    steer() {
      let d = 0;
      if (keys.has('arrowleft') || keys.has('a')) d -= 1;
      if (keys.has('arrowright') || keys.has('d')) d += 1;
      return d;
    },
    // True once for the tick the key went down.
    wasPressed(...names) {
      return names.some((n) => pressed.has(n));
    },
    pointerX() { return pointer.active ? pointer.x : null; },
    pointerClicked() { return pointer.clicked; },
    // Call at the end of each tick: clears the edge-triggered set.
    endTick() {
      pressed.clear();
      pointer.clicked = false;
    },
  };
}
