import { db } from "@/db/database";
import { createEntry } from "@/db/operations";
import type { CognitiveTestBase, CognitiveTestData } from "@/types/metrics";

/**
 * `Omit` over a union keeps only the keys common to every member, which would
 * let any test's result be passed where another's is expected. Distributing
 * over the union preserves each result shape.
 */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

type ResultPayload = DistributiveOmit<CognitiveTestData, keyof CognitiveTestBase>;

export interface SessionContext {
  durationMs: number;
  interrupted: boolean;
}

/**
 * Saves a test result together with the context needed to interpret it.
 *
 * Two pieces of context matter as much as the score itself. Time since the last
 * dose, because a result four hours after a dose says something different from
 * one taken before it. And the device, because reaction times measured on a
 * phone and a laptop are not comparable — mixing them would show a dose effect
 * that is really a change of hardware.
 */
export async function saveCognitiveTestResult(
  result: ResultPayload,
  context: SessionContext,
  occurredAt = Date.now(),
): Promise<void> {
  const base: CognitiveTestBase = {
    durationMs: context.durationMs,
    interrupted: context.interrupted,
    platform: describePlatform(),
    minutesSinceDose: await getMinutesSinceLastDose(occurredAt),
  };

  await createEntry({
    type: "cognitive-test",
    occurredAt,
    data: { ...result, ...base },
  });
}

/** Short device label, e.g. "iPhone · Safari". Undefined when unavailable. */
export function describePlatform(): string | undefined {
  if (typeof navigator === "undefined") {
    return undefined;
  }

  const userAgent = navigator.userAgent;
  const device =
    /iPhone/.test(userAgent)
      ? "iPhone"
      : /iPad/.test(userAgent)
        ? "iPad"
        : /Android/.test(userAgent)
          ? "Android"
          : /Macintosh/.test(userAgent)
            ? "Mac"
            : /Windows/.test(userAgent)
              ? "Windows"
              : /Linux/.test(userAgent)
                ? "Linux"
                : "Unknown device";

  const browser =
    /Edg\//.test(userAgent)
      ? "Edge"
      : /OPR\//.test(userAgent)
        ? "Opera"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Chrome\//.test(userAgent)
            ? "Chrome"
            : /Safari\//.test(userAgent)
              ? "Safari"
              : "Unknown browser";

  return `${device} · ${browser}`;
}

/** Minutes since the most recent dose, or undefined if none in the last day. */
export async function getMinutesSinceLastDose(
  at = Date.now(),
): Promise<number | undefined> {
  const dayAgo = at - 24 * 60 * 60 * 1000;

  const recent = await db.entries
    .where("[type+occurredAt]")
    .between(["medication", dayAgo], ["medication", at], true, true)
    .toArray();

  const latest = recent
    .filter((entry) => !entry.deletedAt)
    .reduce<number | undefined>(
      (newest, entry) =>
        newest === undefined || entry.occurredAt > newest
          ? entry.occurredAt
          : newest,
      undefined,
    );

  if (latest === undefined) {
    return undefined;
  }

  return Math.round((at - latest) / 60000);
}
