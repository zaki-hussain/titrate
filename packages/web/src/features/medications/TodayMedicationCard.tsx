import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Clock, Pill, Settings2, Utensils } from "lucide-react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  IconButton,
} from "@/components/ui";
import {
  useActiveRegimen,
  useCustomDrugs,
  useEntries,
  useRegimens,
} from "@/db/hooks";
import { deleteEntry } from "@/db/operations";
import {
  PkCurveChart,
  type PkDoseMarker,
} from "@/features/pharmacokinetics/PkCurveChart";
import {
  buildSchedulePlan,
  resolveDrugFromRecentDoses,
  describeSchedule,
  formatDose,
  logDose,
  readMedication,
  resolveDrugForMedication,
  resolveRegimenDrug,
} from "@/features/medications/medication";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { formatDuration, formatTime, isToday, startOfDay } from "@/utils/time";
import styles from "./TodayMedicationCard.module.css";

/** How long the undo affordance stays up after a one-tap log. */
const UNDO_WINDOW_MS = 10_000;

/** "just now", or "2h 10m since last". */
function describeSinceLast(elapsedMs: number): string {
  const text = formatDuration(elapsedMs);
  return text === "just now" ? text : `${text} since last`;
}

export function TodayMedicationCard() {
  const navigate = useNavigate();
  const now = useNow();
  const regimen = useActiveRegimen();
  const regimens = useRegimens();
  const customDrugs = useCustomDrugs();
  // Two days of entries: yesterday's evening dose still shapes this morning.
  const recentEntries = useEntries("medication", startOfDay(now) - 24 * 60 * 60 * 1000);

  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const [isLogging, setIsLogging] = useState(false);

  useEffect(() => {
    if (!justLoggedId) {
      return undefined;
    }
    const id = window.setTimeout(() => setJustLoggedId(null), UNDO_WINDOW_MS);
    return () => window.clearTimeout(id);
  }, [justLoggedId]);

  const regimenDrug = resolveRegimenDrug(regimen, customDrugs);
  const historyDrug = useMemo(
    () => (regimenDrug ? undefined : resolveDrugFromRecentDoses(recentEntries, customDrugs)),
    [customDrugs, recentEntries, regimenDrug],
  );
  const drug = regimenDrug ?? historyDrug;

  const todayDoses = useMemo(
    () =>
      recentEntries
        .filter((entry) => isToday(entry.occurredAt, now))
        .map((entry) => ({ entry, medication: readMedication(entry) }))
        .filter(
          (item): item is { entry: typeof item.entry; medication: NonNullable<typeof item.medication> } =>
            item.medication !== undefined,
        )
        .sort((left, right) => left.entry.occurredAt - right.entry.occurredAt),
    [now, recentEntries],
  );

  const curveDoses = useMemo<PkDoseMarker[]>(() => {
    if (!drug) {
      return [];
    }
    return recentEntries
      .map((entry) => ({ entry, medication: readMedication(entry) }))
      .filter(({ medication }) => {
        if (!medication || medication.dose === undefined || medication.dose <= 0) {
          return false;
        }
        return resolveDrugForMedication(medication, [drug])?.id === drug.id;
      })
      .map(({ entry, medication }) => ({
        id: entry.id,
        time: entry.occurredAt,
        doseMg: medication!.dose!,
        withFood: medication!.withFood,
        label: formatDose(medication!.dose!),
      }))
      .sort((left, right) => left.time - right.time);
  }, [drug, recentEntries]);

  const plan = useMemo(
    () =>
      regimen
        ? buildSchedulePlan(
            regimen.scheduleTimes,
            todayDoses.map((item) => item.entry.occurredAt),
            now,
          )
        : undefined,
    [now, regimen, todayDoses],
  );

  const lastDose = todayDoses[todayDoses.length - 1];

  const scheduleMeta = (() => {
    if (!plan || plan.slots.length === 0) {
      const count = todayDoses.length;
      return `${count} ${count === 1 ? "dose" : "doses"} today, as needed`;
    }
    const base = `${plan.takenCount} of ${plan.slots.length} today at ${describeSchedule(
      regimen?.scheduleTimes ?? [],
    )}`;
    return plan.extraCount > 0 ? `${base}, plus ${plan.extraCount} extra` : base;
  })();

  // A 1140px-wide plot needs more than 132px of height to read as a curve.
  const chartHeight = useMediaQuery("(min-width: 900px)") ? 200 : 132;

  const noCurveMessage =
    plan?.nextDue !== undefined
      ? `Nothing active right now. Next dose at ${plan.nextDue.time}.`
      : "Log a dose to see the predicted level.";

  // Without a course set, repeat what was last taken. The button is the whole
  // point of the card, so it must not be a dead control just because the
  // doses were logged without one.
  const oneTapDoseMg =
    regimen?.doseMg ?? curveDoses[curveDoses.length - 1]?.doseMg;

  const handleLogDose = async () => {
    if (!drug || oneTapDoseMg === undefined) {
      return;
    }
    try {
      setIsLogging(true);
      const entry = await logDose({
        drug,
        doseMg: oneTapDoseMg,
        occurredAt: Date.now(),
        withFood: regimen?.withFood ?? false,
      });
      setJustLoggedId(entry.id);
    } finally {
      setIsLogging(false);
    }
  };

  const handleUndo = async () => {
    if (!justLoggedId) {
      return;
    }
    await deleteEntry(justLoggedId);
    setJustLoggedId(null);
  };

  if (regimens.length === 0 && !drug) {
    return (
      <Card>
        <EmptyState
          icon={<Pill size={22} aria-hidden="true" />}
          title="No medication set"
          
          action={
            <ButtonLink to="/settings/medications">Set up medication</ButtonLink>
          }
        />
      </Card>
    );
  }

  if (!regimen && !drug) {
    return (
      <Card>
        <EmptyState
          icon={<Pill size={22} aria-hidden="true" />}
          title="Not currently taking anything"
          
          action={
            <ButtonLink to="/settings/medications">Manage medication</ButtonLink>
          }
        />
      </Card>
    );
  }

  return (
    <Card padding="lg" className={styles.card}>
      <CardHeader
        title={
          <span className={styles.titleRow}>
            {drug?.name ?? "Unknown medication"}
            {regimen ? (
              <span className={styles.dose}>{formatDose(regimen.doseMg)}</span>
            ) : null}
          </span>
        }
        meta={scheduleMeta}
        action={
          <IconButton
            label="Manage medication"
            size="sm"
            onClick={() => navigate("/settings/medications")}
          >
            <Settings2 size={18} aria-hidden="true" />
          </IconButton>
        }
      />

      {drug && curveDoses.length > 0 ? (
        <PkCurveChart
          drug={drug}
          doses={curveDoses}
          referenceDoseMg={oneTapDoseMg}
          height={chartHeight}
          fallback={<p className={styles.noCurve}>{noCurveMessage}</p>}
        />
      ) : (
        <p className={styles.noCurve}>{noCurveMessage}</p>
      )}

      {todayDoses.length > 0 ? (
        <ul className={styles.doseList}>
          {todayDoses.map(({ entry, medication }) => (
            <li key={entry.id}>
              <Link to={`/entry/${entry.id}`} className={styles.doseItem}>
                <Check size={13} aria-hidden="true" className={styles.doseTick} />
                <span className={styles.doseTime}>{formatTime(entry.occurredAt)}</span>
                <span className={styles.doseAmount}>
                  {medication.dose !== undefined
                    ? formatDose(medication.dose, medication.doseUnit)
                    : "—"}
                </span>
                {medication.withFood ? (
                  <Utensils size={12} aria-label="With food" className={styles.doseFood} />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className={styles.footer}>
        {justLoggedId ? (
          <div className={styles.confirmation} role="status">
            <Badge tone="success" icon={<Check size={12} />}>
              Dose logged
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => void handleUndo()}>
              Undo
            </Button>
          </div>
        ) : (
          <>
            <Button
              size="lg"
              fullWidth
              className={styles.logButton}
              icon={<Pill size={18} />}
              disabled={isLogging || !drug || oneTapDoseMg === undefined}
              onClick={() => void handleLogDose()}
            >
              {isLogging ? "Logging…" : "Log dose"}
            </Button>
            <div className={styles.secondaryRow}>
              <Link className={styles.secondaryLink} to="/log?type=medication">
                Different dose or time
              </Link>
              {plan && plan.overdue.length > 0 ? (
                <span className={styles.overdue}>
                  <Clock size={13} aria-hidden="true" />
                  Due since {plan.overdue[plan.overdue.length - 1]!.time}
                </span>
              ) : plan?.nextDue ? (
                <span className={styles.nextDue}>
                  <Clock size={13} aria-hidden="true" />
                  Next {plan.nextDue.time}
                </span>
              ) : lastDose ? (
                <span className={styles.nextDue}>
                  <Clock size={13} aria-hidden="true" />
                  {describeSinceLast(now - lastDose.entry.occurredAt)}
                </span>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
