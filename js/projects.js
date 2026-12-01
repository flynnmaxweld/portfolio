/**
 * Selected Work — Unified Cinematic Expandable Project Stack
 */
(() => {
  const work = document.querySelector("[data-work]");
  const stack = document.querySelector("[data-work-stack]");
  if (!work || !stack) return;

  const items = Array.from(stack.querySelectorAll("[data-proj]"));
  if (!items.length) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let activeIdx = 0;
  let raf = 0;

  function setActive(nextIdx) {
    const clamped = Math.max(0, Math.min(items.length - 1, nextIdx));
    if (clamped === activeIdx && items[0].classList.contains("is-active")) return;
    activeIdx = clamped;
    const adjIdx = activeIdx < items.length - 1 ? activeIdx + 1 : activeIdx - 1;
    items.forEach((el, i) => {
      const isAct = i === activeIdx;
      el.classList.toggle("is-active", isAct);
      el.classList.toggle("is-adj", i === adjIdx);
      const btn = el.querySelector(".proj__pill");
      if (btn) btn.setAttribute("aria-expanded", String(isAct));
    });
  }

  function syncScroll() {
    raf = 0;
    if (reduce.matches) return;
    const rect = work.getBoundingClientRect();
    const scrollable = Math.max(1, work.offsetHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
    const exact = progress * (items.length - 1);
    const targetIdx = Math.round(exact);
    setActive(targetIdx);
  }

  function onScroll() {
    if (!raf) raf = requestAnimationFrame(syncScroll);
  }

  if (!reduce.matches) {
    work.classList.add("is-live");
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    setActive(0);
    syncScroll();
  }

  // Clicking a collapsed pill smoothly scrolls to that project
  items.forEach((el, i) => {
    const btn = el.querySelector(".proj__pill");
    if (!btn) return;
    btn.addEventListener("click", () => {
      setActive(i);
      if (!reduce.matches && work.classList.contains("is-live")) {
        const scrollable = Math.max(1, work.offsetHeight - window.innerHeight);
        const top = work.offsetTop + ((i + 0.15) / items.length) * scrollable;
        window.scrollTo({ top, behavior: "smooth" });
      }
    });
  });
})();
