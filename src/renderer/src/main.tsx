import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./theme.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 2_000,
    },
  },
});

window.aureel?.onInvalidate(() => {
  void queryClient.invalidateQueries();
});

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("missing Aureel root element");

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <div className="aureel-root">
        <App />
      </div>
    </QueryClientProvider>
  </StrictMode>
);
