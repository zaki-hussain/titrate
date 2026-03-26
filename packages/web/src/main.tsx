import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { requestPersistentStorage } from "@/db/database";
import "@/styles/global.css";

void requestPersistentStorage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
