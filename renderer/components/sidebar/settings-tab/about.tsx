import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import useUpscaylVersion from "@/components/hooks/use-upscayl-version";
import { api } from "@/lib/api";

const REPO = "https://github.com/jorgeadev/sharpen-studio";

function Link({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="ss-link" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** Settings → About: version, licence and credits (see NOTICE.md). */
export function About() {
  const t = useAtomValue(translationAtom);
  const version = useUpscaylVersion();

  return (
    <section className="flex flex-col gap-3" aria-labelledby="about-title">
      <p id="about-title" className="text-sm font-medium">
        {t("SETTINGS.ABOUT.TITLE")}
      </p>
      <div className="rounded-box border-base-content/10 flex flex-col gap-3 border p-4 text-xs leading-relaxed">
        <p>
          <span className="font-serif text-base">{t("TITLE")}</span>{" "}
          <span className="ss-mono text-base-content/60">
            {version ? `v${version}` : ""} · {api.kind}
          </span>
        </p>
        <p className="text-base-content/80">{t("SETTINGS.ABOUT.DESCRIPTION")}</p>
        <p className="flex flex-wrap gap-x-3">
          <Link href={REPO}>{t("FOOTER.SOURCE_CODE")}</Link>
          <Link href={`${REPO}/blob/main/LICENSE`}>AGPL-3.0</Link>
          <Link href={`${REPO}/blob/main/NOTICE.md`}>{t("SETTINGS.ABOUT.NOTICES")}</Link>
        </p>

        <p className="ss-mono text-base-content/50 mt-1 text-[10px] tracking-widest uppercase">
          {t("SETTINGS.ABOUT.CREDITS")}
        </p>
        <ul className="text-base-content/80 flex flex-col gap-2">
          <li>
            {t("SETTINGS.ABOUT.BASED_ON")} <Link href="https://github.com/upscayl/upscayl">Upscayl</Link>{" "}
            · Nayam Amarshe, TGS963 {t("SETTINGS.ABOUT.AND_CONTRIBUTORS")} (AGPL-3.0)
          </li>
          <li>
            {t("SETTINGS.ABOUT.ENGINE")}{" "}
            <Link href="https://github.com/upscayl/upscayl-ncnn">upscayl-ncnn</Link>,{" "}
            {t("SETTINGS.ABOUT.ENGINE_BASED_ON")}{" "}
            <Link href="https://github.com/xinntao/Real-ESRGAN">Real-ESRGAN</Link> · Xintao Wang (BSD-3-Clause)
          </li>
          <li>
            {t("SETTINGS.ABOUT.MODELS")} HFA2k · Helaman; Remacri · FoolhardyVEVO; UltraSharp, UltraMix
            Balanced · Kim2091; Standard, Lite, Digital Art · Upscayl.{" "}
            <Link href={`${REPO}/blob/main/MODEL_LICENSES.md`}>{t("SETTINGS.ABOUT.MODEL_LICENSES")}</Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
