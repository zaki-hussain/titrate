import { type ChangeEvent, useId } from "react";
import { Field } from "./Field";
import styles from "./controls.module.css";

interface TextareaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  className?: string;
}

export function Textarea({
  label,
  value,
  onChange,
  hint,
  error,
  placeholder,
  rows = 3,
  disabled = false,
  className,
}: TextareaProps) {
  const id = useId();
  const errorId = `${id}-error`;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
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
      <textarea
        id={id}
        className={`${styles.control} ${styles.textarea} ${
          error ? styles.controlError : ""
        }`}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
    </Field>
  );
}
