
  import { createRoot } from "react-dom/client";
  import App from "./App.tsx";
  import "./index.css";

  createRoot(document.getElementById("root")!).render(<App />);
  
  // Register service worker by default in production on same-origin
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const inIframe = window.self !== window.top;
    if (!inIframe) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' })
          .then((registration) => {
            console.log('[SW] Registered:', registration);
          })
          .catch((err) => {
            console.error('[SW] Registration failed:', err);
          });
      });
    }
  }
  