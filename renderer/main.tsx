import "./styles/globals.css";
import { Provider } from "jotai";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "react-error-boundary";
import App from "./App";
import ErrorFallback from "./components/error-fallback";
import useTranslation from "./components/hooks/use-translation";
import { Toaster } from "./components/sharpen/glass";

/** The glass toast stack, with its buttons in the app's language. */
function AppToaster() {
  const t = useTranslation();
  return <Toaster title={t("TOASTS.TITLE")} labels={{ less: t("TOASTS.SHOW_LESS"), clear: t("TOASTS.CLEAR") }} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Provider>
        <App />
        <AppToaster />
      </Provider>
    </ErrorBoundary>
  </StrictMode>,
);
