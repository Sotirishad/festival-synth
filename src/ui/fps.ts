// Small FPS counter in the top-left corner. Updates twice per second.

export function createFpsCounter(el: HTMLElement) {
  let frames = 0;
  let last = performance.now();
  return {
    tick(now: number, visible: boolean) {
      el.classList.toggle('hidden', !visible);
      frames++;
      if (now - last >= 500) {
        el.textContent = `${Math.round((frames * 1000) / (now - last))} fps`;
        frames = 0;
        last = now;
      }
    },
  };
}
