/**
 * Sharpen Studio controls: the app's own names for the Liquid Glass kit.
 * Call sites use these, never the kit directly, so the look (amber accent,
 * dark glass) lives in one place and a kit update touches only this file.
 */

import { useLayoutEffect, useRef, useState } from "react";
import Checkbox from "@/components/liquid-glass/controls/Checkbox";
import RangeSlider from "@/components/liquid-glass/controls/RangeSlider";
import Switch from "@/components/liquid-glass/controls/Switch";
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass/glass-button";
import { GlassSelect, type GlassSelectOption } from "@/components/liquid-glass/glass-select";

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
      // One kit step up from the name: the kit's sm/md (32/40 px) read cramped
      // in the sidebar. xs 32 · sm 40 · md 48 · lg 64.
      size={size === "xs" ? "sm" : size === "sm" ? "md" : size === "md" ? "lg" : "xl"}
      className={`${look} ${className}`.trim()}
      {...props}
    />
  );
}

/**
 * The kit's controls take no accessible name (their `label` prop is visible
 * text). Name the inner switch, checkbox or slider after each render.
 */
function useAccessibleName(label: string, deps: unknown[]) {
  const ref = useRef<HTMLSpanElement & HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current
      ?.querySelectorAll("[role=switch], [role=checkbox], [role=slider]")
      .forEach((el) => el.setAttribute("aria-label", label));
  }, [label, ...deps]);
  return ref;
}

type ToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** What the switch turns on, for screen readers (the visible label sits beside it). */
  label: string;
};

/** On/off switch. Put the visible label next to it yourself (the kit shows a demo label otherwise). */
export function Toggle({ checked, onChange, disabled, label }: ToggleProps) {
  const [revision, handle] = useStrictValue(checked, onChange);
  const ref = useAccessibleName(label, [revision]);
  return (
    <span className="ss-toggle inline-flex" ref={ref}>
      <Switch
        key={revision}
        label=""
        checked={checked}
        onChange={handle}
        disabled={disabled}
        color={AMBER}
        theme="dark"
        size="sm"
      />
    </span>
  );
}

type CheckBoxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
};

export function CheckBox({ checked, onChange, disabled, label }: CheckBoxProps) {
  const [revision, handle] = useStrictValue(checked, onChange);
  const ref = useAccessibleName(label, [revision]);
  return (
    <span className="inline-flex" ref={ref}>
      <Checkbox
        key={revision}
        label=""
        checked={checked}
        onChange={handle}
        disabled={disabled}
        color={AMBER}
        theme="dark"
        size="sm"
      />
    </span>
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
  label: string;
};

/** Slider without icons or a value bubble; callers show the value in their label. */
export function Range({ value, onChange, min, max, step = 1, className = "", disabled, label }: RangeProps) {
  const ref = useAccessibleName(label, []);
  return (
    <div
      ref={ref}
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

export type SelectOption = GlassSelectOption;

type SelectProps = {
  /** Shown as a step caption above the select, and its accessible name. */
  label: string;
  /** Keep the name for screen readers but show no caption (a caption is already nearby). */
  hideLabel?: boolean;
  options: SelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * The kit's GlassSelect: its list grows out of the button as one body of
 * glass. Fills its row; caption and size match the sidebar (globals.css,
 * `.ss-select`).
 */
export function Select({
  label,
  hideLabel = false,
  options,
  value,
  onChange,
  placeholder,
  disabled,
  className = "",
}: SelectProps) {
  return (
    <GlassSelect
      label={label}
      options={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next)}
      placeholder={placeholder}
      disabled={disabled}
      tempo="quick"
      className={`ss-select w-full min-w-0 ${hideLabel ? "ss-select-label-hidden" : ""} ${className}`.trim()}
    />
  );
}
