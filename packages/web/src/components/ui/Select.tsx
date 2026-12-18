import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Field } from "./Field";
import styles from "./controls.module.css";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  label: string;
  options: SelectOption[];
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options?: SelectOption[];
  /** Use instead of `options` to render <optgroup> sections. */
  groups?: SelectOptionGroup[];
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function Select({
  label,
  value,
  onChange,
  options,
  groups,
  placeholder,
  hint,
  error,
  required = false,
  disabled = false,
  className,
}: SelectProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      errorId={errorId}
      className={className}
    >
      <div className={styles.selectWrap}>
        <select
          id={id}
          className={`${styles.control} ${styles.select} ${
            error ? styles.controlError : ""
          }`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
          {groups?.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {option.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <span className={styles.selectChevron}>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </div>
    </Field>
  );
}
