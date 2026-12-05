/**
 * Sharpen Studio controls: the app's own names for the Liquid Glass kit.
 * Call sites use these, never the kit directly, so the look (amber accent,
 * dark glass) lives in one place and a kit update touches only this file.
 */
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass";
import Checkbox from "@/components/liquid-glass/controls/Checkbox";
import RangeSlider from "@/components/liquid-glass/controls/RangeSlider";
import Switch from "@/components/liquid-glass/controls/Switch";
import { useRef, useState } from "react";

/**
 * The kit's controls keep their own copy of the value and only resync when the
 * prop changes. When the parent refuses a change (the prop stays the same),
 * remount the control so it shows the real value again.
 */
function useStrictValue(checked: boolean, onChange: (checked: boolean) => void) {
  const latest = useRef(checked);
  latest.current = checked;
  const [revision, setRevision] = useState(0);
  const handle = (next: boolean) => {
    onChange(next);
    setTimeout(() => {
      if (latest.current !== next) setRevision((r) => r + 1);
    }, 0);
  };
  return [revision, handle] as const;
}

/** The kit takes literal colours, not CSS variables. Keep in sync with --ss-amber. */
export const AMBER = "#e2b269";

type ButtonVariant = "default" | "primary" | "ghost";
type ButtonSize = "xs" | "sm" | "md" | "lg";

export type ButtonProps = Omit<GlassButtonProps, "material" | "size" | "tint"> & {
  /** `primary`: the one main action on a screen (amber, tinted glass). */
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({ variant = "default", size = "md", className = "", ...props }: ButtonProps) {
  const look =
    variant === "primary"
      ? "ss-btn ss-btn-primary bg-[#e2b269] text-[#191307]"
      : variant === "ghost"
        ? "ss-btn ss-btn-ghost"
        : "ss-btn";
  return (
    <GlassButton
      material={variant === "primary" ? "tinted" : "clear"}
      tint={variant === "ghost" ? 0.15 : 0.35}
      size={size === "xs" ? "sm" : size}
      className={`${look} ${className}`.trim()}
      {...props}
    />
  );
}

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
};

/** On/off switch. Put the visible label next to it yourself (the kit shows a demo label otherwise). */
export function Toggle({ checked, onChange, disabled, ...aria }: ToggleProps) {
  const [revision, handle] = useStrictValue(checked, onChange);
  return (
    <span className="ss-toggle inline-flex" {...aria}>
      <Switch key={revision} label="" checked={checked} onChange={handle} disabled={disabled} color={AMBER} theme="dark" size="sm" />
    </span>
  );
}

type CheckBoxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function CheckBox({ checked, onChange, disabled }: CheckBoxProps) {
  const [revision, handle] = useStrictValue(checked, onChange);
  return (
    <Checkbox key={revision} label="" checked={checked} onChange={handle} disabled={disabled} color={AMBER} theme="dark" size="sm" />
  );
}

type RangeProps = {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  className?: string;
  /** The kit's slider has no disabled state: block input and dim it here. */
  disabled?: boolean;
};

/** Slider without icons or a value bubble; callers show the value in their label. */
export function Range({ value, onChange, min, max, step = 1, className = "", disabled }: RangeProps) {
  return (
    <div
      className={`ss-range ${disabled ? "pointer-events-none opacity-40" : ""} ${className}`.trim()}
      aria-disabled={disabled || undefined}
      inert={disabled || undefined}
    >
      <RangeSlider
        label=""
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        color={AMBER}
        theme="dark"
        size="sm"
        startIcon="none"
        endIcon="none"
        showValue={false}
      />
    </div>
  );
}
