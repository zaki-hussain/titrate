import { EntryCard } from "@/components/EntryCard/EntryCard";
import { Card } from "@/components/Card/Card";
import { useEntries } from "@/db/hooks";
import styles from "@/pages/HistoryPage.module.css";

export function HistoryPage() {
  const entries = useEntries();
  const groups = groupEntriesByDay(entries);

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>History</h2>
        <p className={styles.count}>{entries.length} entries</p>
      </header>

      {entries.length === 0 ? (
        <Card className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>No entries yet</h3>
          <p className={styles.emptyText}>Add your first entry from the Log page.</p>
        </Card>
      ) : (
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
      )}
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

  return Array.from(grouped.entries()).map(([key, groupEntries]) => ({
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
