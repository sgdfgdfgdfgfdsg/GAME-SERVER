import "@fontsource/neucha/cyrillic-400.css";
import "@fontsource/neucha/latin-400.css";
import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./giveaways.css";
import "./redesign.css";
import "./minimal.css";
import "./gamehub.css";
import "./pages.css";
import "./ui.css";
import "./mobile.css";
import "./v2.css";
import "./light-servers.css";
import "./light-store.css";
import "./light-notice.css";
import "./light-legal.css";
import "./light-misc.css";
import "./fx";

const container = document.getElementById("root")!;
const application = <React.StrictMode><App /></React.StrictMode>;

if (container.hasChildNodes()) {
  hydrateRoot(container, application);
} else {
  createRoot(container).render(application);
}

// Cursor spotlight: cards read --mx/--my to draw a soft light that follows the pointer.
if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
  const sel = ".gh-bento li, .gh-steps li, .gh-wipe-list li, .gh-final-card, .server-card, .tl-side, .lb-podium > *, .gh-faq details, .page-panel, .faq-section details";
  document.addEventListener("pointermove", (e) => {
    const el = (e.target as Element | null)?.closest?.(sel) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", e.clientX - r.left + "px");
    el.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });
}
