import "../styles/globals.css";
import Head from "next/head";
import { AppProps } from "next/app";
import { Provider } from "jotai";
import "react-tooltip/dist/react-tooltip.css";
import { Toaster } from "@/components/ui/toaster";
import { Tooltip } from "react-tooltip";
import PostHogProviderWrapper from "@/components/posthog-provider-wrapper";
import { useEffect } from "react";

const DEFAULT_THEME = "sharpen";

const MyApp = ({ Component, pageProps }: AppProps) => {
  // theme-change only writes data-theme once the user picks a theme, so set
  // the default here; the scoped theme CSS needs the attribute on <html>.
  useEffect(() => {
    const root = document.documentElement;
    if (!localStorage.getItem("theme") && !root.getAttribute("data-theme")) {
      root.setAttribute("data-theme", DEFAULT_THEME);
    }
  }, []);

  return (
    <>
      <Head>
        <title>Upscayl</title>
      </Head>
      <base href="./" />

      <Provider>
        <PostHogProviderWrapper>
          <Component {...pageProps} data-theme="sharpen" />
          <Toaster />
          <Tooltip
            className="z-[999] max-w-sm break-words !bg-secondary"
            id="tooltip"
          />
        </PostHogProviderWrapper>
      </Provider>
    </>
  );
};

export default MyApp;
