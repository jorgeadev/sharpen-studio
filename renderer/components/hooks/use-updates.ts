import { atom, useAtom, useAtomValue } from "jotai";
import { useCallback, useEffect } from "react";
import { api, type UpdateInfo } from "@/lib/api";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import { translationAtom } from "@/atoms/translations-atom";

type UpdateState =
  | { phase: "idle" }
  | { phase: "checking" }
  | { phase: "upToDate" }
  | { phase: "available"; info: UpdateInfo }
  | { phase: "installing"; info: UpdateInfo; percent: number | null }
  | { phase: "error"; message: string; info?: UpdateInfo };

const updateAtom = atom<UpdateState>({ phase: "idle" });
/** The automatic check runs once per app session, whichever component asks first. */
let autoChecked = false;

/** Wait a moment after launch, so the check never slows the first paint. */
const STARTUP_DELAY_MS = 5000;

/** Update state shared by the banner and Settings. */
export default function useUpdates() {
  const [state, setState] = useAtom(updateAtom);
  const t = useAtomValue(translationAtom);
  // The Rust side answers with a code (OFFLINE, FAILED) or, for install, an English sentence.
  const errorText = useCallback(
    (e: unknown) => {
      const code = String(e);
      return code === "OFFLINE" || code === "FAILED" ? t(`UPDATES.ERRORS.${code}`) : code;
    },
    [t],
  );
  const autoUpdate = useAtomValue(autoUpdateAtom);
  const updates = api.updates;

  const check = useCallback(async () => {
    if (!updates) return;
    setState({ phase: "checking" });
    try {
      const info = await updates.check();
      setState(info ? { phase: "available", info } : { phase: "upToDate" });
    } catch (e) {
      setState({ phase: "error", message: errorText(e) });
    }
  }, [updates, setState, errorText]);

  const install = useCallback(
    async (info: UpdateInfo) => {
      if (!updates) return;
      setState({ phase: "installing", info, percent: null });
      try {
        await updates.install((done, total) =>
          setState({ phase: "installing", info, percent: total ? Math.round((done / total) * 100) : null }),
        );
      } catch (e) {
        setState({ phase: "error", message: String(e), info });
      }
    },
    [updates, setState],
  );

  // One automatic check per session, only when the user allows it.
  useEffect(() => {
    if (!updates || !autoUpdate || autoChecked) return;
    const timer = setTimeout(() => {
      if (autoChecked) return;
      autoChecked = true;
      void check();
    }, STARTUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [updates, autoUpdate, check]);

  return { supported: !!updates, state, check, install, dismiss: () => setState({ phase: "idle" }) };
}
