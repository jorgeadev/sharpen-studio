import { atom, useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { api, type GpuCheck } from "@/lib/api";

type State = { check: GpuCheck | null; checking: boolean; started: boolean };

const gpuCheckAtom = atom<State>({ check: null, checking: false, started: false });

/** The startup GPU check, shared by the notice and the GPU ID setting. */
export default function useGpuCheck() {
  const [state, setState] = useAtom(gpuCheckAtom);

  const run = useCallback(
    async (again = false) => {
      setState((s) => ({ ...s, checking: true, started: true }));
      try {
        const check = await api.checkGpu(again);
        setState({ check, checking: false, started: true });
      } catch (e) {
        setState({ check: { status: "failed", message: String(e), devices: [] }, checking: false, started: true });
      }
    },
    [setState],
  );

  useEffect(() => {
    if (!state.started) void run();
  }, [state.started, run]);

  return { ...state, recheck: () => run(true) };
}
