import { useId } from "react";
import styles from "./Select.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  onAddNew?: () => void;
}

export function Select({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  required = false,
  disabled = false,
  onAddNew,
}: SelectProps) {
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const addNewOptionValue = "__add_new_option__";

  return (
    <div className={styles.container}>
      <label className={styles.label} htmlFor={selectId}>
        {label}
      </label>
      <div className={styles.wrapper}>
        <select
          id={selectId}
          className={`${styles.select}${error ? ` ${styles.error}` : ""}`}
          value={value}
          onChange={(event) => {
            const nextValue = event.target.value;
            if (nextValue === addNewOptionValue) {
              onAddNew?.();
              return;
            }
            onChange(nextValue);
          }}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {onAddNew ? <option value={addNewOptionValue}>+ Add new</option> : null}
        </select>
        <span className={styles.caret} aria-hidden="true">
          ▼
        </span>
      </div>
      {error ? (
        <p id={errorId} className={styles.message} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
