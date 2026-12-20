/**
 * Runs `callback` once, after the page has loaded and the browser is free, or straight away when the visitor
 * starts using the page. For decoration (3D scenes) that must not delay the text and buttons.
 * Returns a function that cancels it.
 */
export function whenIdle(callback) {
  const events = ["scroll", "pointerdown", "pointermove", "keydown", "touchstart"];
  let idleId = 0;
  let timerId = 0;
  let done = false;

  const cancel = () => {
    done = true;
    if (idleId) window.cancelIdleCallback?.(idleId);
    clearTimeout(timerId);
    window.removeEventListener("load", schedule);
    events.forEach((name) => window.removeEventListener(name, run));
  };
  function run() {
    if (done) return;
    cancel();
    callback();
  }
  // Safari has no requestIdleCallback.
  function schedule() {
    if (window.requestIdleCallback) idleId = window.requestIdleCallback(run, { timeout: 2500 });
    else timerId = setTimeout(run, 300);
  }

  events.forEach((name) => window.addEventListener(name, run, { passive: true }));
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return cancel;
}

/** Runs `callback` once, when `element` is about to scroll into view. Returns a function that cancels it. */
export function whenNear(element, callback, margin = "600px") {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      io.disconnect();
      callback();
    },
    { rootMargin: `${margin} 0px` }
  );
  io.observe(element);
  return () => io.disconnect();
}
