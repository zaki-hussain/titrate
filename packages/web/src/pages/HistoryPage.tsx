import { useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { EntryCard } from "@/components/entries/EntryCard";
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { useEntries } from "@/db/hooks";
import type { Entry } from "@/types/metrics";
import { isSameDay, startOfDay } from "@/utils/time";
import styles from "@/pages/HistoryPage.module.css";

const PAGE_SIZE = 50;

const TYPE_FILTERS = [
  { value: "medication", label: "Doses" },
  { value: "cognitive-test", label: "Tests" },
  { value: "blood-pressure", label: "Blood pressure" },
  { value: "heart-rate", label: "Heart rate" },
  { value: "meal", label: "Meals" },
  { value: "weight", label: "Weight" },
  { value: "height", label: "Height" },
  { value: "note", label: "Notes" },
] as const;

export function HistoryPage() {
  const entries = useEntries();
  // Empty means everything: the page opens showing all of it, and filters
  // narrow from there rather than being a prerequisite.
  const [activeTypes, setActiveTypes] = useState<string[]>([]);
  const [visiblePages, setVisiblePages] = useState(1);

  const availableFilters = useMemo(() => {
    const present = new Set(entries.map((entry) => entry.type));
    return TYPE_FILTERS.filter((filter) => present.has(filter.value));
  }, [entries]);

  const filtered = useMemo(
    () =>
      activeTypes.length === 0
        ? entries
        : entries.filter((entry) => activeTypes.includes(entry.type)),
    [activeTypes, entries],
  );

  const visible = filtered.slice(0, visiblePages * PAGE_SIZE);
  const groups = useMemo(() => groupByDay(visible), [visible]);
  const hasMore = visible.length < filtered.length;

  const toggleType = (type: string) => {
    setVisiblePages(1);
    setActiveTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="History"
        meta={
          activeTypes.length === 0
            ? `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`
            : `${filtered.length} of ${entries.length} entries`
        }
      />

      {availableFilters.length > 1 ? (
        <div className={styles.filters} role="group" aria-label="Filter by type">
          <button
            type="button"
            aria-pressed={activeTypes.length === 0}
            className={`${styles.chip} ${
              activeTypes.length === 0 ? styles.chipActive : ""
            }`}
            onClick={() => {
              setActiveTypes([]);
              setVisiblePages(1);
            }}
          >
            All
          </button>
          {availableFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={activeTypes.includes(filter.value)}
              className={`${styles.chip} ${
                activeTypes.includes(filter.value) ? styles.chipActive : ""
              }`}
              onClick={() => toggleType(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      ) : null}

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clock3 size={22} aria-hidden="true" />}
            title="Nothing logged yet"
            action={<ButtonLink to="/log">Log an entry</ButtonLink>}
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No entries of that type"
            size="sm"
            action={
              <Button variant="secondary" onClick={() => setActiveTypes([])}>
                Show all
              </Button>
            }
          />
        </Card>
      ) : (
        <>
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
          {hasMore ? (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setVisiblePages((page) => page + 1)}
            >
              Load more
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

interface DayGroup {
  key: number;
  label: string;
  entries: Entry[];
}

function groupByDay(entries: Entry[]): DayGroup[] {
  const groups = new Map<number, Entry[]>();

  for (const entry of entries) {
    const key = startOfDay(entry.occurredAt);
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => right - left)
    .map(([key, dayEntries]) => ({
      key,
      label: formatDayLabel(key),
      entries: dayEntries,
    }));
}

function formatDayLabel(timestamp: number): string {
  const now = Date.now();
  if (isSameDay(timestamp, now)) {
    return "Today";
  }
  if (isSameDay(timestamp, now - 24 * 60 * 60 * 1000)) {
    return "Yesterday";
  }

  const date = new Date(timestamp);
  const includeYear = date.getFullYear() !== new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: includeYear ? "numeric" : undefined,
  });
}
