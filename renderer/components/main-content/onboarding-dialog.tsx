import { useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Dialog } from "@/components/sharpen/glass";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import useTranslation from "../hooks/use-translation";
import LanguageSwitcher from "../sidebar/settings-tab/language-switcher";
import { Button, Toggle } from "@/components/sharpen/controls";
import SharpenLogo from "@/components/icons/sharpen-logo";
import { api } from "@/lib/api";

const STORAGE_KEY = "showOnboarding";

/** A thin-bordered panel, like the rest of the app. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    // A dark, faint fill: the kit reads the colour behind a control to pick light or dark
    // glass, and a white fill (however faint) would make the language select light.
    <div className="w-full rounded-2xl border border-white/10 bg-black/25 p-6 text-left text-sm">
      {children}
    </div>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return <p className="ss-mono text-base-content/50 mb-3 text-[10px] tracking-widest uppercase">{children}</p>;
}

function WelcomeStep() {
  const t = useTranslation();
  return (
    <Panel>
      <div className="flex items-center justify-between gap-6">
        <label className="text-base-content/70 text-xs tracking-widest uppercase">{t("SETTINGS.LANGUAGE.TITLE")}</label>
        <LanguageSwitcher hideLabel={true} />
      </div>
    </Panel>
  );
}

function OfflineStep() {
  const t = useTranslation();
  const [autoUpdate, setAutoUpdate] = useAtom(autoUpdateAtom);
  return (
    <Panel>
      <ul className="flex flex-col gap-3">
        {(["NO_ACCOUNT", "NO_UPLOAD", "GPU"] as const).map((key) => (
          <li key={key} className="flex gap-3">
            <span aria-hidden className="bg-secondary mt-2 h-px w-3 shrink-0" />
            <span className="text-base-content/85">{t(`ONBOARDING_DIALOG.OFFLINE.${key}`)}</span>
          </li>
        ))}
      </ul>
      {/* Builds that can update themselves (not the browser preview). */}
      {(api.kind === "electron" || api.updates) && (
        <div className="border-base-content/10 mt-5 flex items-center justify-between gap-4 border-t pt-4">
          <div>
            <p className="text-xs tracking-widest uppercase">{t("SETTINGS.AUTO_UPDATE.TITLE")}</p>
            <p className="text-base-content/60 text-xs">{t("ONBOARDING_DIALOG.OFFLINE.UPDATES")}</p>
          </div>
          <Toggle checked={autoUpdate} onChange={setAutoUpdate} label={t("SETTINGS.AUTO_UPDATE.TITLE")} />
        </div>
      )}
    </Panel>
  );
}

function FilesStep() {
  const t = useTranslation();
  return (
    <Panel>
      <Caption>{t("ONBOARDING_DIALOG.FILES.EXAMPLE")}</Caption>
      <div className="flex flex-col gap-1.5 text-xs">
        <p className="ss-mono text-base-content/60">{t("ONBOARDING_DIALOG.FILES.FOLDER")}</p>
        <p className="ss-mono pl-5">beach.jpg</p>
        <p className="pl-5">
          <span className="ss-mono text-secondary">beach_upscayl_4x_upscayl-standard-4x.png</span>
          <span className="text-base-content/50"> ← {t("ONBOARDING_DIALOG.FILES.NEW")}</span>
        </p>
      </div>
      <ul className="text-base-content/85 mt-5 flex flex-col gap-2">
        <li>{t("ONBOARDING_DIALOG.FILES.SAME_FOLDER")}</li>
        <li>{t("ONBOARDING_DIALOG.FILES.BATCH")}</li>
        <li>{t("ONBOARDING_DIALOG.FILES.CHANGE")}</li>
      </ul>
    </Panel>
  );
}

const MODEL_GUIDE = [
  ["upscayl-standard-4x", "STANDARD"],
  ["upscayl-lite-4x", "LITE"],
  ["high-fidelity-4x", "HIGH_FIDELITY"],
  ["digital-art-4x", "DIGITAL_ART"],
] as const;

function ModelsStep() {
  const t = useTranslation();
  return (
    <Panel>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
        {MODEL_GUIDE.map(([id, key]) => (
          <div key={id} className="contents">
            <dt className="font-medium">{t(`APP.MODEL_SELECTION.MODELS.${id}.NAME`)}</dt>
            <dd className="text-base-content/75">{t(`ONBOARDING_DIALOG.MODELS.${key}`)}</dd>
          </div>
        ))}
      </dl>
      <p className="border-base-content/10 text-base-content/70 mt-5 border-t pt-4 text-xs">
        {t("ONBOARDING_DIALOG.MODELS.NON_COMMERCIAL")}
      </p>
      <p className="text-base-content/70 mt-2 text-xs">{t("ONBOARDING_DIALOG.MODELS.COMPARE")}</p>
    </Panel>
  );
}

const STEPS = [
  { key: "WELCOME", Body: WelcomeStep },
  { key: "OFFLINE", Body: OfflineStep },
  { key: "FILES", Body: FilesStep },
  { key: "MODELS", Body: ModelsStep },
] as const;

/** First run: what the app does, that it is offline, where files go, which model to pick. */
export function OnboardingDialog() {
  const t = useTranslation();
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    setOpen(stored === null ? true : JSON.parse(stored));
  }, []);

  const finish = () => {
    setOpen(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(false));
  };

  const { key, Body } = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : finish())}
      title={t(`ONBOARDING_DIALOG.${key}.TITLE`)}
      description={t(`ONBOARDING_DIALOG.${key}.DESCRIPTION`)}
      closeLabel={t("APP.DIALOG_BOX.CLOSE")}
      maxWidth={42}
      center
      className="ss-onboarding"
      eyebrow={
        <>
          {step === 0 && <SharpenLogo variant="mark" className="text-secondary h-14 w-12" />}
          <p className="ss-mono text-base-content/50 text-[10px] tracking-widest uppercase" aria-hidden>
            {step + 1} / {STEPS.length}
          </p>
        </>
      }
    >
      <Body />

      <div className="flex w-full flex-row items-center justify-between gap-2 pt-2">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              {t("ONBOARDING_DIALOG.BACK_BUTTON_TITLE")}
            </Button>
          ) : (
            <Button variant="ghost" onClick={finish}>
              {t("ONBOARDING_DIALOG.SKIP_BUTTON_TITLE")}
            </Button>
          )}
          <Button variant="primary" className="min-w-40" onClick={() => (isLast ? finish() : setStep(step + 1))}>
            {isLast ? t("ONBOARDING_DIALOG.GET_STARTED_BUTTON_TITLE") : t("ONBOARDING_DIALOG.NEXT_BUTTON_TITLE")}
          </Button>
      </div>
    </Dialog>
  );
}
