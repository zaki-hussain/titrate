import { type ChangeEvent, useId } from "react";
import { Field } from "./Field";
import styles from "./controls.module.css";

type InputType = "text" | "number" | "time" | "date" | "datetime-local";

interface InputProps {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: InputType;
  hint?: string;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | "any";
  inputMode?: "text" | "numeric" | "decimal";
  suggestions?: string[];
  autoComplete?: string;
  autoFocus?: boolean;
  className?: string;
}

export function Input({
  label,
  value,
  onChange,
  type = "text",
  hint,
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
  autoFocus,
  className,
}: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const uniqueSuggestions = dedupe(suggestions);
  const listId = uniqueSuggestions.length > 0 ? `${id}-suggestions` : undefined;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
  };

  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      errorId={errorId}
      className={className}
    >
      <input
        id={id}
        className={`${styles.control} ${error ? styles.controlError : ""}`}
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
        list={listId}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {listId ? (
        <datalist id={listId}>
          {uniqueSuggestions.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      ) : null}
    </Field>
  );
}

function dedupe(values?: string[]): string[] {
  if (!values) {
    return [];
  }
  const seen = new Set<string>();
  for (const value of values) {
    const trimmed = value.trim();
    if (trimmed) {
      seen.add(trimmed);
    }
  }
  return [...seen];
}
