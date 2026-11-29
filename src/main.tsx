import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./styles/index.css";
import "./lib/gsap";
import "./lib/store";
import App from "./App";
import { profile } from "./content/profile";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// A little something for whoever opens the console.
console.log(
  `%c ${profile.site} %c hey, fellow dev — press \` on the page for a real shell. source: ${profile.repo}`,
  "background:#b6ff3b;color:#0b0d05;font-weight:700;padding:2px 6px",
  "color:#8b9099",
);
