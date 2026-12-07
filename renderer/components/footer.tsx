import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";

const REPO_URL = "https://github.com/jorgeadev/sharpen-studio";

// AGPL-3.0 section 13: users must be able to get the source of the build they run.
function Footer() {
  const t = useAtomValue(translationAtom);

  return (
    <div className="border-base-content/10 text-base-content/50 border-t px-4 py-2.5 text-center text-[11px]">
      <p>
        {t("FOOTER.COPYRIGHT")} {new Date().getFullYear()} · {t("TITLE")} ·{" "}
        <a
          className="hover:text-base-content underline underline-offset-2"
          href={REPO_URL}
          target="_blank"
          rel="noopener"
        >
          {t("FOOTER.SOURCE_CODE")}
        </a>{" "}
        ·{" "}
        <a
          className="hover:text-base-content underline underline-offset-2"
          href={`${REPO_URL}/blob/main/LICENSE`}
          target="_blank"
          rel="noopener"
        >
          AGPL-3.0
        </a>
      </p>
      <p>
        {t("FOOTER.BASED_ON")}{" "}
        <a
          className="hover:text-base-content underline underline-offset-2"
          href="https://github.com/upscayl/upscayl"
          target="_blank"
          rel="noopener"
        >
          Upscayl
        </a>{" "}
        · Nayam Amarshe &amp; TGS963
      </p>
    </div>
  );
}

export default Footer;
