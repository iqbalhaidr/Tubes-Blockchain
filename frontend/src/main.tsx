import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadConfig } from "./config";
import "./index.css";
import { AppProviders } from "./lib/app";

const root = createRoot(document.getElementById("root")!);

loadConfig()
  .then((config) => {
    root.render(
      <StrictMode>
        <AppProviders config={config}>
          <App />
        </AppProviders>
      </StrictMode>,
    );
  })
  .catch((error: Error) => {
    root.render(
      <div className="mx-auto mt-20 max-w-xl rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <h1 className="mb-2 text-lg font-semibold">Konfigurasi frontend belum lengkap</h1>
        <p>{error.message}</p>
      </div>,
    );
  });
