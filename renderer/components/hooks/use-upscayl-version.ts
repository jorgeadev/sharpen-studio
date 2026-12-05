import { api } from "@/lib/api";
import { useEffect, useState } from "react";

const useUpscaylVersion = () => {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    api.getAppVersion().then(setVersion);
  }, []);

  return version;
};

export default useUpscaylVersion;
