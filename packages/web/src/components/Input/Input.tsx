import { type ChangeEvent, useId } from "react";
import styles from "./Input.module.css";

type InputType = "text" | "number" | "time" | "date" | "datetime-local";

interface InputProps {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: InputType;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  inputMode?: "text" | "numeric" | "decimal";
}

export function Input({
  label,
  value,
  onChange,
  type = "text",
  error,
  placeholder,
  required = false,
  disabled = false,
  min,
  max,
  step,
  inputMode,
}: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`${styles.input} ${error ? styles.inputError : ""}`}
        value={value}
        onChange={handleChange}
        type={type}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
