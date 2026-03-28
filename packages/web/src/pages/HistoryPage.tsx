import { useEffect, useMemo, useRef, useState } from "react";
import { Filter } from "lucide-react";
import { EntryCard } from "@/components/EntryCard/EntryCard";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { useEntries } from "@/db/hooks";
import styles from "@/pages/HistoryPage.module.css";

const PAGE_SIZE = 50;
const DEFAULT_FILTER_TYPES = [
  "medication",
  "blood-pressure",
  "heart-rate",
  "weight",
  "height",
  "meal",
  "note",
  "cognitive-test",
];

const TYPE_LABELS: Record<string, string> = {
  medication: "Medication",
  "blood-pressure": "Blood Pressure",
  "heart-rate": "Heart Rate",
  weight: "Weight",
  height: "Height",
  meal: "Meal",
  note: "Note",
  "cognitive-test": "Cognitive Test",
};

export function HistoryPage() {
  const entries = useEntries();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [visiblePage, setVisiblePage] = useState(1);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const knownFilterTypesRef = useRef<Set<string>>(new Set(DEFAULT_FILTER_TYPES));

  const filterOptions = useMemo(() => {
    const discoveredTypes = Array.from(new Set(entries.map((entry) => entry.type)));
    const known = DEFAULT_FILTER_TYPES.filter((type) => discoveredTypes.includes(type));
    const unknown = discoveredTypes.filter((type) => !DEFAULT_FILTER_TYPES.includes(type));
    const allTypes = [...new Set([...known, ...DEFAULT_FILTER_TYPES, ...unknown])];
    return allTypes.map((type) => ({
      value: type,
      label: TYPE_LABELS[type] ?? type,
    }));
  }, [entries]);

  useEffect(() => {
    for (const option of filterOptions) {
      if (!knownFilterTypesRef.current.has(option.value)) {
        knownFilterTypesRef.current.add(option.value);
      }
    }
  }, [filterOptions]);

  const selectedTypeKey = useMemo(
    () => [...selectedTypes].sort((left, right) => left.localeCompare(right)).join("|"),
    [selectedTypes],
  );

  useEffect(() => {
    setVisiblePage(1);
  }, [selectedTypeKey]);

  const filteredEntries = useMemo(
    () => entries.filter((entry) => selectedTypes.includes(entry.type)),
    [entries, selectedTypes],
  );
  const visibleEntries = filteredEntries.slice(0, visiblePage * PAGE_SIZE);
  const groups = groupEntriesByDay(visibleEntries);
  const hasMore = visibleEntries.length < filteredEntries.length;

  const toggleType = (type: string) => {
    setSelectedTypes((current) =>
      current.includes(type)
        ? current.filter((selectedType) => selectedType !== type)
        : [...current, type],
    );
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>History</h2>
        <Button variant="secondary" onClick={() => setIsFilterOpen(true)}>
          <span className={styles.filterButtonContent}>
            <Filter size={16} aria-hidden="true" />
            Filter
          </span>
        </Button>
      </header>

      <p className={styles.count}>
        {filteredEntries.length} of {entries.length} entries
      </p>

      {entries.length === 0 ? (
        <Card className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>No entries yet</h3>
          <p className={styles.emptyText}>Add your first entry from the Log page.</p>
        </Card>
      ) : selectedTypes.length === 0 ? (
        <Card className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>Choose data to view</h3>
          <p className={styles.emptyText}>
            Select one or more entry types with Filter before viewing history.
          </p>
          <Button variant="secondary" onClick={() => setIsFilterOpen(true)}>
            <span className={styles.filterButtonContent}>
              <Filter size={16} aria-hidden="true" />
              Choose data types
            </span>
          </Button>
        </Card>
      ) : filteredEntries.length === 0 ? (
        <Card className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>No matching entries</h3>
          <p className={styles.emptyText}>Try changing your metric filters.</p>
        </Card>
      ) : (
        <>
          <div className={styles.groups}>
            {groups.map((group) => (
              <section key={group.key} className={styles.group}>
                <h3 className={styles.groupTitle}>{group.label}</h3>
                <div className={styles.groupEntries}>
                  {group.entries.map((entry) => (
                    <EntryCard key={entry.id} entry={entry} />
                  ))}
                </div>
              </section>
            ))}
          </div>
          {hasMore ? (
            <Button fullWidth variant="secondary" onClick={() => setVisiblePage((page) => page + 1)}>
              Load more
            </Button>
          ) : null}
        </>
      )}

      {isFilterOpen ? (
        <div className={styles.filterOverlay} onClick={() => setIsFilterOpen(false)}>
          <Card
            className={styles.filterPanel}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-label="Filter history entries by metric type"
          >
            <h3 className={styles.filterTitle}>Filter by metric</h3>
            <div className={styles.filterOptions}>
              {filterOptions.map((option) => (
                <label key={option.value} className={styles.filterOption}>
                  <input
                    className={styles.filterCheckbox}
                    type="checkbox"
                    checked={selectedTypes.includes(option.value)}
                    onChange={() => toggleType(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            <Button fullWidth onClick={() => setIsFilterOpen(false)}>
              Done
            </Button>
          </Card>
        </div>
      ) : null}
    </section>
  );
}

interface EntryLike {
  id: string;
  occurredAt: number;
}

interface EntryGroup<TEntry> {
  key: string;
  label: string;
  entries: TEntry[];
}

function groupEntriesByDay<TEntry extends EntryLike>(entries: TEntry[]): EntryGroup<TEntry>[] {
  const grouped = new Map<string, TEntry[]>();

  for (const entry of entries) {
    const date = new Date(entry.occurredAt);
    const key = formatDateKey(date);
    const list = grouped.get(key) ?? [];
    list.push(entry);
    grouped.set(key, list);
  }

  return Array.from(grouped.entries())
    .sort(([left], [right]) => (left < right ? 1 : -1))
    .map(([key, groupEntries]) => ({
      key,
      label: formatGroupLabel(key),
      entries: groupEntries,
    }));
}

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatGroupLabel(key: string): string {
  const [year, month, day] = key.split("-").map((part) => Number.parseInt(part, 10));
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return key;
  }

  const date = new Date(year, month - 1, day);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (isSameDay(date, today)) {
    return "Today";
  }

  if (isSameDay(date, yesterday)) {
    return "Yesterday";
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isSameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}
