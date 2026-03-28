export function normalizeSourceInput(value: string | undefined): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function extractSourceFromData(data: unknown): string | undefined {
  if (!data || typeof data !== "object") {
    return undefined;
  }

  const raw = (data as Record<string, unknown>).source;
  return normalizeSourceInput(typeof raw === "string" ? raw : undefined);
}

export function mergeSources(values: Iterable<string>): string[] {
  const seen = new Map<string, string>();
  for (const value of values) {
    const normalized = normalizeSourceInput(value);
    if (!normalized) {
      continue;
    }
    const key = normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, normalized);
    }
  }

  return Array.from(seen.values()).sort((left, right) => left.localeCompare(right));
}
