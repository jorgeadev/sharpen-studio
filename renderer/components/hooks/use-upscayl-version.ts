import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const useUpscaylVersion = () => {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    api.getAppVersion().then(setVersion);
  }, []);

  return version;
};

export default useUpscaylVersion;
