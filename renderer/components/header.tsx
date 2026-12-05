import { FEATURE_FLAGS } from "@common/feature-flags";
import React from "react";
import SharpenLogo from "@/components/icons/sharpen-logo";
import { useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";

export default function Header({ version }: { version: string }) {
  const t = useAtomValue(translationAtom);

  return (
    <a
      href="https://github.com/jorgeadev/sharpen-studio"
      target="_blank"
      className={`outline-none focus-visible:ring-2`}
      data-tooltip-id="tooltip"
      data-tooltip-content={t("HEADER.GITHUB_BUTTON_TITLE")}
    >
      <div className="flex items-center gap-3 border-b border-base-content/10 px-5 py-4">
        <SharpenLogo variant="mark" className="text-secondary inline-block h-9 w-8" />
        <div className="flex flex-col justify-center">
          <h1 className="text-2xl leading-none">
            {t("TITLE")}{" "}
            <span className="ss-mono text-[10px] text-base-content/40">
              {version} {FEATURE_FLAGS.APP_STORE_BUILD && "Mac"}
            </span>
          </h1>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-base-content/40">{t("HEADER.DESCRIPTION")}</p>
        </div>
      </div>
    </a>
  );
}
