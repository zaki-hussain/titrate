import styles from "./SegmentedControl.module.css";

export interface SegmentOption<TValue extends string> {
  value: TValue;
  label: string;
}

interface SegmentedControlProps<TValue extends string> {
  /** Accessible name for the group; rendered visually unless `hideLabel`. */
  label: string;
  value: TValue;
  options: ReadonlyArray<SegmentOption<TValue>>;
  onChange: (value: TValue) => void;
  hideLabel?: boolean;
  size?: "sm" | "md";
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * A small set of mutually exclusive choices. Preferred over a <select> when
 * there are two to four short options, because the choices stay visible.
 */
export function SegmentedControl<TValue extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
  size = "md",
  fullWidth = false,
  disabled = false,
  className,
}: SegmentedControlProps<TValue>) {
  return (
    <div className={[styles.wrap, className].filter(Boolean).join(" ")}>
      {hideLabel ? null : <span className={styles.label}>{label}</span>}
      <div
        className={[
          styles.group,
          styles[size],
          fullWidth ? styles.fullWidth : "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="radiogroup"
        aria-label={label}
      >
        {options.map((option) => {
          const isActive = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={disabled}
              className={`${styles.segment} ${isActive ? styles.segmentActive : ""}`}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
