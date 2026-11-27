import { ref, computed, onScopeDispose, getCurrentScope } from 'vue';

export interface UseTimeTickOptions {
  /** `deltaMs` is the time since the previous onTick call */
  onTick: (deltaMs: number, now: number) => void;
  /** Minimum ms between onTick calls. Default 0: every animation frame. */
  interval?: number;
}

export function useTimeTick(options: UseTimeTickOptions) {
  const timer = ref<number | null>(null);
  let lastTime = 0;

  const isRunning = computed(() => timer.value !== null);

  function run() {
    if (timer.value !== null) return;
    lastTime = performance.now();
    timer.value = window.requestAnimationFrame(tick);
  }

  function tick(now: number) {
    // schedule first so a throwing callback can't leave the timer stuck
    timer.value = window.requestAnimationFrame(tick);
    const delta = now - lastTime;
    if (delta < (options.interval ?? 0)) return;
    lastTime = now;
    try {
      options.onTick(delta, now);
    } catch (err) {
      console.error('useTimeTick: onTick threw', err);
    }
  }

  function stop() {
    if (timer.value !== null) {
      window.cancelAnimationFrame(timer.value);
      timer.value = null;
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(stop);
  }

  return {
    run,
    stop,
    isRunning
  };
}
