import { useEffect } from "react";
import { api } from "@/lib/api";
import useLogger from "./use-logger";

export const initCustomModels = () => {
  const logit = useLogger();

  useEffect(() => {
    const customModelsPath = JSON.parse(localStorage.getItem("customModelsPath"));
    if (customModelsPath !== null) {
      api.requestCustomModels(customModelsPath);
      logit("GET_MODELS_LIST: ", customModelsPath);
    }
  }, []);
};
