import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React from "react";

const REPO_URL = "https://github.com/jorgeadev/sharpen-studio";

// AGPL-3.0 section 13: users must be able to get the source of the build they run.
function Footer() {
  const t = useAtomValue(translationAtom);

  return (
    <div className="ss-mono border-base-content/10 text-base-content/40 border-t px-4 py-2.5 text-center text-[10px]">
      <p>
        {t("FOOTER.COPYRIGHT")} {new Date().getFullYear()} · {t("TITLE")} ·{" "}
        <a
          className="hover:text-base-content underline underline-offset-2"
          href={REPO_URL}
          target="_blank"
        >
          {t("FOOTER.SOURCE_CODE")}
        </a>{" "}
        ·{" "}
        <a
          className="hover:text-base-content underline underline-offset-2"
          href={`${REPO_URL}/blob/main/LICENSE`}
          target="_blank"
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
        >
          Upscayl
        </a>{" "}
        · Nayam Amarshe &amp; TGS963
      </p>
    </div>
  );
}

export default Footer;
