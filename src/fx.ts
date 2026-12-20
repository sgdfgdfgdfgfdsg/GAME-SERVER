// Premium micro-interactions: cursor spotlight on cards and scroll reveal. Pure progressive enhancement.
const SPOT = ".server-card, .page-panel, .store-product-card, .rules-grid > *, .server-list li, .giveaway-feature, .clan-panel, .faq-section details, .hero-meta li, .store-checkout, .account-panel";
const REVEAL = ".content-section > *, .rules-grid > *, .store-product-card, .server-list li, .faq-section details, .page-section .page-columns > *, .page-section .store-layout > *, .page-section .upcoming-wipes li, .page-section .wipe-days > div, .page-section .showcase > *, .page-section .legal-text > *";

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (fine && !reduced) {
    let raf = 0;
    document.addEventListener("pointermove", (event) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const card = (event.target as Element | null)?.closest?.(SPOT) as HTMLElement | null;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", event.clientX - rect.left + "px");
        card.style.setProperty("--my", event.clientY - rect.top + "px");
      });
    }, { passive: true });
  }

  if (!reduced && "IntersectionObserver" in window) {
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("rl-in");
        io.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    let revealIndex = 0;
    const scan = () => {
      revealIndex = 0;
      document.querySelectorAll(REVEAL).forEach((el) => {
        if (seen.has(el)) return;
        if (el.closest(".page-section, .gh")) { seen.add(el); return; } // those pages assemble themselves in CSS
        seen.add(el);
        const top = el.getBoundingClientRect().top;
        if (top < window.innerHeight * 0.92) return; // already visible: never hide above-the-fold content
        (el as HTMLElement).style.setProperty("--rd", (revealIndex++ % 4) * 70 + "ms");
        el.classList.add("rl-reveal");
        io.observe(el);
      });
    };
    let timer = 0;
    const schedule = () => { window.clearTimeout(timer); timer = window.setTimeout(scan, 120); };
    window.addEventListener("load", schedule);
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }
}
