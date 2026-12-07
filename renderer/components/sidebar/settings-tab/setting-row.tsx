import type { ReactNode } from "react";

/**
 * One setting: its name and what it does on the left, its control on the right. `children` sit
 * below at full width (a slider, a path, a warning, a list of devices).
 */
export function SettingRow({
  title,
  description,
  control,
  value,
  children,
  titleId,
  disabled = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  control?: ReactNode;
  /** The current value, shown amber after the title (2×, 40%). */
  value?: ReactNode;
  children?: ReactNode;
  titleId?: string;
  disabled?: boolean;
}) {
  return (
    <div className={`ss-setting-row ${disabled ? "opacity-50" : ""}`}>
      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <p className="ss-row-title" id={titleId}>
            {title}
            {value !== undefined && <span className="ss-field-value ml-2">{value}</span>}
          </p>
          {description && <div className="ss-row-description">{description}</div>}
        </div>
        {control && <div className="flex shrink-0 items-center gap-2 pt-0.5">{control}</div>}
      </div>
      {children && <div className="mt-3 flex flex-col gap-2">{children}</div>}
    </div>
  );
}

/** A titled group of settings rows, on one card. */
export function SettingsSection({
  id,
  title,
  description,
  icon,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={`settings-${id}`}
      data-settings-section={id}
      aria-labelledby={`settings-${id}-title`}
      className="scroll-mt-8"
    >
      <header className="mb-3 flex items-start gap-3">
        <span className="ss-section-icon" aria-hidden>
          {icon}
        </span>
        <div>
          <h2 id={`settings-${id}-title`} className="ss-section-title">
            {title}
          </h2>
          {description && <p className="ss-row-description mt-0.5">{description}</p>}
        </div>
      </header>
      <div className="ss-settings-card">{children}</div>
    </section>
  );
}
