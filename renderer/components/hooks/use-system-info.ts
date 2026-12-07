import { useEffect, useState } from "react";
import { api, type SystemInfo } from "@/lib/api";

const useSystemInfo = () => {
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);

  useEffect(() => {
    api.getSystemInfo().then(setSystemInfo);
  }, []);
  return { systemInfo };
};

export default useSystemInfo;
