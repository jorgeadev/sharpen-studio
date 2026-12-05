import type { SVGProps } from "react";

/**
 * Sharpen Studio's own line icons: a 16-unit grid, 1.5 strokes, square-ish
 * joins, drawn to sit with the hairline borders. Colour follows `color`.
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 16, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
      {...rest}
    >
      {children}
    </svg>
  );
}

/** A window with its side panel; `open` draws the panel filled. */
export function IconSidePanel({ open, ...rest }: IconProps & { open: boolean }) {
  return (
    <Icon {...rest}>
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.75" />
      <path d="M6 2.75v10.5" />
      {open && <path d="M3.5 5.25h1M3.5 7.25h1M3.5 9.25h1" strokeWidth={1.25} />}
    </Icon>
  );
}

/** View options: two sliders. */
export function IconViewOptions(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 5h11M2.5 11h11" />
      <circle cx="5.5" cy="5" r="1.75" fill="var(--icon-knob, #0d0d10)" />
      <circle cx="10.5" cy="11" r="1.75" fill="var(--icon-knob, #0d0d10)" />
    </Icon>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 3.5 5.5 8l4.5 4.5" />
    </Icon>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 3.5 10.5 8 6 12.5" />
    </Icon>
  );
}
