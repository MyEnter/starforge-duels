// Mouse and keyboard input, mapped into the canvas's 1280x720 space.
export function attachInput(canvas, handlers) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * 1280,
      y: ((ev.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('mousemove', (ev) => handlers.move(toGame(ev)));
  canvas.addEventListener('click', (ev) => handlers.click(toGame(ev)));
  canvas.addEventListener('touchstart', (ev) => {
    const touch = ev.changedTouches[0];
    handlers.click(toGame(touch));
    ev.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', (ev) => handlers.key(ev.key));
}
