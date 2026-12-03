import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import "@/index.css";
import App, { LandingPageChrome } from "@/App";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const landingHeader = document.getElementById("landing-header");
const root = ReactDOM.createRoot(landingHeader || document.getElementById("root"));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      {landingHeader ? (
        <LandingPageChrome footer={document.getElementById("landing-footer")} />
      ) : (
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      )}
    </BrowserRouter>
  </React.StrictMode>,
);
