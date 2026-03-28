import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { requestPersistentStorage } from "@/db/database";
import "@/styles/global.css";
import { initializeStoredTheme, initializeStoredAccent } from "@/features/settings/theme";

registerSW({ immediate: true });

void requestPersistentStorage();
void initializeStoredTheme();
void initializeStoredAccent();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
