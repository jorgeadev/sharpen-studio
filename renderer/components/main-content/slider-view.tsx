import React, { useCallback, useState } from "react";
import { ReactCompareSlider } from "react-compare-slider";
import { CompareHandle } from "./compare-handle";
import useTranslation from "../hooks/use-translation";

const SliderView = ({
  sanitizedImagePath,
  sanitizedUpscaledImagePath,
  zoomAmount,
}: {
  sanitizedImagePath: string;
  sanitizedUpscaledImagePath: string;
  zoomAmount: string;
}) => {
  const t = useTranslation();

  const [backgroundPosition, setBackgroundPosition] = useState("0% 0%");

  const handleMouseMove = useCallback((e: any) => {
    const { left, top, width, height } = e.target.getBoundingClientRect();
    const x = ((e.pageX - left) / width) * 100;
    const y = ((e.pageY - top) / height) * 100;
    setBackgroundPosition(`${x}% ${y}%`);
  }, []);

  return (
    <ReactCompareSlider
      itemOne={
        <>
          <p className="ss-compare-label absolute bottom-4 left-4 z-10">
            {t("APP.SLIDER.ORIGINAL_TITLE")}
          </p>

          <img
            /* USE REGEX TO GET THE FILENAME AND ENCODE IT INTO PROPER FORM IN ORDER TO AVOID ERRORS DUE TO SPECIAL CHARACTERS */
            src={sanitizedImagePath}
            alt={t("APP.SLIDER.ORIGINAL_TITLE")}
            onMouseMove={handleMouseMove}
            style={
              {
                objectFit: "contain",
                backgroundPosition: "0% 0%",
                transformOrigin: backgroundPosition,
                "--zoom-amount": zoomAmount,
              } as React.CSSProperties
            }
            className="from-base-300 to-base-100 h-full w-full bg-gradient-to-br transition-transform group-hover:scale-[var(--zoom-amount)]"
          />
        </>
      }
      itemTwo={
        <>
          <p className="ss-compare-label absolute right-4 bottom-4 z-10">
            {t("APP.SLIDER.UPSCAYLED_TITLE")}
          </p>
          <img
            /* USE REGEX TO GET THE FILENAME AND ENCODE IT INTO PROPER FORM IN ORDER TO AVOID ERRORS DUE TO SPECIAL CHARACTERS */
            src={sanitizedUpscaledImagePath}
            alt={t("APP.SLIDER.UPSCAYLED_TITLE")}
            style={
              {
                objectFit: "contain",
                backgroundPosition: "0% 0%",
                transformOrigin: backgroundPosition,
                "--zoom-amount": zoomAmount,
              } as React.CSSProperties
            }
            onMouseMove={handleMouseMove}
            className="from-base-300 to-base-100 h-full w-full bg-gradient-to-br transition-transform group-hover:scale-[var(--zoom-amount)]"
          />
        </>
      }
      handle={<CompareHandle />}
      className="group h-screen"
    />
  );
};

export default SliderView;
