import React from "react";

// Sharpen Studio mark: a cut gem split by a compare line. The left half is
// stepped pixels (low resolution), the right half a clean edge (sharpened).
// Keep in sync with renderer/public/logo.svg.
const PIXEL_HALF =
  "M130 242V242H151V214H172V186H193V158H214V130H235V102H251V410H235V382H214V354H193V326H172V298H151V270H130Z";
const SHARP_HALF = "M261 95L382 256L261 417Z";

type SharpenLogoProps = React.SVGProps<SVGSVGElement> & {
  /** "tile": the full app icon. "mark": just the gem, in currentColor. */
  variant?: "tile" | "mark";
};

const SharpenLogo = ({ variant = "tile", ...rest }: SharpenLogoProps) => {
  const id = React.useId();

  if (variant === "mark") {
    return (
      <svg viewBox="96 64 320 384" fill="currentColor" aria-hidden="true" {...rest}>
        <path d={PIXEL_HALF} />
        <path d={SHARP_HALF} />
        <rect x="255" y="60" width="2" height="392" fillOpacity="0.6" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 512 512" role="img" aria-label="Sharpen Studio" {...rest}>
      <defs>
        <radialGradient id={id} cx="0.22" cy="0.12" r="0.9">
          <stop offset="0" stopColor="#e2b269" stopOpacity="0.16" />
          <stop offset="0.6" stopColor="#e2b269" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="32" y="32" width="448" height="448" rx="104" fill="#0d0d10" />
      <rect x="32" y="32" width="448" height="448" rx="104" fill={`url(#${id})`} />
      <rect
        x="33"
        y="33"
        width="446"
        height="446"
        rx="103"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.14"
        strokeWidth="2"
      />
      <path fill="#e2b269" d={PIXEL_HALF} />
      <path fill="#e2b269" d={SHARP_HALF} />
      <rect x="255" y="60" width="2" height="392" fill="#e2b269" fillOpacity="0.6" />
    </svg>
  );
};

export default SharpenLogo;
