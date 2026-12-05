import { useEffect } from "react";
import useLogger from "./use-logger";
import { api } from "@/lib/api";

export const initCustomModels = () => {
  const logit = useLogger();

  useEffect(() => {
    const customModelsPath = JSON.parse(
      localStorage.getItem("customModelsPath"),
    );
    if (customModelsPath !== null) {
      api.requestCustomModels(customModelsPath);
      logit("🎯 GET_MODELS_LIST: ", customModelsPath);
    }
  }, []);
};
