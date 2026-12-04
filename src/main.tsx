import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// A page left open across a deploy asks for files that no longer exist. Reload once
// to get the new version instead of showing a blank screen.
window.addEventListener("vite:preloadError", (event) => {
  const key = "jampot_reloaded_for_update";
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(<App />);
