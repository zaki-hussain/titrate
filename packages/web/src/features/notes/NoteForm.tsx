import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { createEntry } from "@/db/operations";
import styles from "@/features/notes/NoteForm.module.css";

const TAG_SUGGESTIONS = [
  "illness",
  "travel",
  "stress",
  "poor sleep",
  "exercise",
  "alcohol",
];

interface NoteFormErrors {
  text?: string;
  occurredAt?: string;
}

export function NoteForm() {
  const navigate = useNavigate();

  const [text, setText] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [errors, setErrors] = useState<NoteFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const visibleSuggestions = useMemo(
    () =>
      TAG_SUGGESTIONS.filter(
        (suggestion) => !tags.some((tag) => normalizeTag(tag) === normalizeTag(suggestion)),
      ),
    [tags],
  );

  const addTag = (rawTag: string) => {
    const nextTag = rawTag.trim();
    if (!nextTag) {
      return;
    }

    setTags((current) => {
      if (current.some((tag) => normalizeTag(tag) === normalizeTag(nextTag))) {
        return current;
      }
      return [...current, nextTag];
    });
  };

  const removeTag = (tagToRemove: string) => {
    setTags((current) =>
      current.filter((tag) => normalizeTag(tag) !== normalizeTag(tagToRemove)),
    );
  };

  const handleTagInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" && event.key !== ",") {
      return;
    }

    event.preventDefault();
    addTag(tagInput);
    setTagInput("");
  };

  const handleAddTagClick = () => {
    addTag(tagInput);
    setTagInput("");
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: NoteFormErrors = {};
    const trimmedText = text.trim();
    const occurredAtTimestamp = new Date(occurredAt).getTime();

    if (!trimmedText) {
      nextErrors.text = "Note text is required.";
    }
    if (!Number.isFinite(occurredAtTimestamp)) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setIsSaving(true);
      await createEntry({
        type: "note",
        occurredAt: occurredAtTimestamp,
        data: {
          text: trimmedText,
          tags: tags.length > 0 ? tags : undefined,
        },
      });
      navigate("/");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSave(event)}>
      <div className={styles.textField}>
        <label className={styles.label} htmlFor="note-text">
          Note
        </label>
        <textarea
          id="note-text"
          className={`${styles.textarea} ${errors.text ? styles.textareaError : ""}`}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setErrors((current) => ({ ...current, text: undefined }));
          }}
          rows={4}
          aria-invalid={Boolean(errors.text)}
        />
        {errors.text ? <p className={styles.errorText}>{errors.text}</p> : null}
      </div>

      <div className={styles.tagsSection}>
        <label className={styles.label} htmlFor="note-tags-input">
          Tags (optional)
        </label>
        <div className={styles.tagInputRow}>
          <input
            id="note-tags-input"
            className={styles.tagInput}
            value={tagInput}
            onChange={(event) => setTagInput(event.target.value)}
            onKeyDown={handleTagInputKeyDown}
            placeholder="Type a tag and press Enter"
          />
          <Button
            variant="secondary"
            onClick={handleAddTagClick}
            disabled={!tagInput.trim().length}
          >
            Add
          </Button>
        </div>
        <div className={styles.tagList}>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={styles.tagPill}
              onClick={() => removeTag(tag)}
              aria-label={`Remove tag ${tag}`}
            >
              {tag} ×
            </button>
          ))}
          {tags.length === 0 ? <span className={styles.tagHint}>No tags selected</span> : null}
        </div>
        <div className={styles.suggestions}>
          {visibleSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={styles.suggestionPill}
              onClick={() => addTag(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      <Input
        label="Time"
        type="datetime-local"
        value={occurredAt}
        onChange={(next) => {
          setOccurredAt(next);
          setErrors((current) => ({ ...current, occurredAt: undefined }));
        }}
        error={errors.occurredAt}
      />
      <p className={styles.helperText}>Defaults to now. You can edit if logging later.</p>

      <Button type="submit" fullWidth disabled={isSaving}>
        {isSaving ? "Saving..." : "Save Note"}
      </Button>
    </form>
  );
}

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase();
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
