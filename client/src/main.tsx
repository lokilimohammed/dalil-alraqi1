import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if (!window.location.hash) {
  window.location.hash = "#/";
}

import { applyTheme, isDark } from "./lib/session";
applyTheme(isDark());
createRoot(document.getElementById("root")!).render(<App />);
