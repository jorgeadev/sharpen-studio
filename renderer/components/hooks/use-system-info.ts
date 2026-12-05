import { api, type SystemInfo } from "@/lib/api";
import { useEffect, useState } from "react";

const useSystemInfo = () => {
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);

  useEffect(() => {
    api.getSystemInfo().then(setSystemInfo);
  }, []);
  return { systemInfo };
};

export default useSystemInfo;
