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
  suggestions?: string[];
  autoComplete?: string;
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
  suggestions,
  autoComplete,
}: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const suggestionListId =
    suggestions && suggestions.length > 0 ? `${id}-suggestions` : undefined;
  const uniqueSuggestions =
    suggestionListId && suggestions
      ? Array.from(
          suggestions.reduce((set, item) => {
            const trimmed = item.trim();
            if (trimmed.length > 0) {
              set.add(trimmed);
            }
            return set;
          }, new Set<string>()),
        )
      : [];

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
        list={suggestionListId}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {suggestionListId ? (
        <datalist id={suggestionListId}>
          {uniqueSuggestions.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      ) : null}
    </div>
  );
}
