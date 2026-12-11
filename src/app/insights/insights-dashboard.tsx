"use client";

import Image from "next/image";
import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Download,
  Heart,
  MoonStar,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  getMoodForScore,
  getMoodScore,
  getReflectionSnapshot,
  getServerReflectionSnapshot,
  clearReflectionEntries,
  showReflectionStorageError,
  subscribeToReflections,
  type Mood,
  type ReflectionEntry,
} from "../reflections";
import { usePlusStatus } from "../plus-status";
import { useAuthSession } from "../../lib/auth";
import type { ReactNode } from "react";

const DAY_COUNT = 14;
const CHART_WIDTH = 720;
const CHART_HEIGHT = 290;
const CHART_PADDING = { top: 28, right: 24, bottom: 38, left: 42 };
interface CalendarSnapshot {
  now: Date | null;
}

const SERVER_CALENDAR_SNAPSHOT: CalendarSnapshot = { now: null };
let clientCalendarSnapshot: CalendarSnapshot | null = null;

function getCalendarSnapshot(): CalendarSnapshot {
  if (typeof window === "undefined") {
    return SERVER_CALENDAR_SNAPSHOT;
  }
  if (!clientCalendarSnapshot) {
    clientCalendarSnapshot = { now: new Date() };
  }
  return clientCalendarSnapshot;
}

function getServerCalendarSnapshot(): CalendarSnapshot {
  return SERVER_CALENDAR_SNAPSHOT;
}

function subscribeToCalendar() {
  return () => {};
}

const SAMPLE_MOODS: Mood[] = [
  "Restless",
  "Steady",
  "Overwhelmed",
  "Steady",
  "Calm",
  "Restless",
  "Calm",
  "Deeply Peaceful",
  "Steady",
  "Calm",
  "Deeply Peaceful",
  "Calm",
  "Calm",
  "Deeply Peaceful",
];
const SAMPLE_TAGS = [
  ["Racing Thoughts", "Work Stress"],
  ["Work Stress", "Tired"],
  ["Racing Thoughts", "Sleep Debt"],
  ["Work Stress", "Grounded"],
  ["Grateful", "Grounded"],
  ["Sleep Debt", "Tired"],
  ["Grateful"],
  ["Grounded", "Grateful"],
  ["Tired"],
  ["Grateful", "Work Stress"],
  ["Grounded", "Grateful"],
  ["Grateful"],
  ["Grounded", "Grateful"],
  ["Grounded", "Grateful"],
];
const SAMPLE_NOTES = [
  "A lot to hold today. I took a short walk before bed.",
  "The day felt full, but I made time for a quiet cup of tea.",
  "My thoughts were moving quickly tonight.",
  "I felt a little more settled after talking with a friend.",
  "I noticed a few small things I was thankful for.",
  "I could use a little more rest this week.",
  "A slower evening helped me feel more at ease.",
  "The fresh air and a familiar routine felt grounding.",
  "I am tired, and I can let that be enough for tonight.",
  "A kind message changed the tone of my evening.",
  "I found a quiet moment to myself.",
  "I appreciated having time to pause.",
  "The evening felt gentle and unhurried.",
  "I feel ready to let the day settle.",
];

interface TrendDay {
  date: Date;
  dateKey: string;
  entries: ReflectionEntry[];
  averageScore: number | null;
  mood: Mood | null;
  notedSleepDebt: boolean;
}

interface ChartPoint {
  day: TrendDay;
  index: number;
  x: number;
  y: number;
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeCsvCell(value: string): string {
  const safeValue = /^[\u0000-\u0020]*[=+\-@]/.test(value)
    ? `'${value}`
    : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

function createSampleJourney(): ReflectionEntry[] {
  const today = new Date();
  return SAMPLE_MOODS.map((mood, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (DAY_COUNT - index - 1),
      19,
      20,
    );
    return {
      id: `sample-${getLocalDateKey(date)}`,
      timestamp: date.toISOString(),
      mood,
      tags: SAMPLE_TAGS[index],
      brainDump: SAMPLE_NOTES[index],
      reframer:
        index === 2
          ? {
              stressfulThought: "I have to solve everything tonight.",
              objectiveFact: "I can take one small step tomorrow.",
              release: "The idea that I need to have every answer now.",
            }
          : null,
    };
  });
}

function getTrendDays(entries: ReflectionEntry[], now: Date): TrendDay[] {
  const entriesByDate = new Map<string, ReflectionEntry[]>();

  entries.forEach((entry) => {
    const entryDate = new Date(entry.timestamp);
    const dateKey = getLocalDateKey(entryDate);
    const currentEntries = entriesByDate.get(dateKey) ?? [];
    currentEntries.push(entry);
    entriesByDate.set(dateKey, currentEntries);
  });

  return Array.from({ length: DAY_COUNT }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (DAY_COUNT - index - 1),
    );
    const dateKey = getLocalDateKey(date);
    const dayEntries = entriesByDate.get(dateKey) ?? [];
    const averageScore =
      dayEntries.length > 0
        ? dayEntries.reduce(
            (total, entry) => total + getMoodScore(entry.mood),
            0,
          ) / dayEntries.length
        : null;

    return {
      date,
      dateKey,
      entries: dayEntries,
      averageScore,
      mood: averageScore === null ? null : getMoodForScore(averageScore),
      notedSleepDebt: dayEntries.some((entry) =>
        entry.tags.includes("Sleep Debt"),
      ),
    };
  });
}

function getCurrentCalmStreak(entries: ReflectionEntry[], now: Date): number {
  const scoresByDate = new Map<string, number[]>();
  entries.forEach((entry) => {
    const dateKey = getLocalDateKey(new Date(entry.timestamp));
    const scores = scoresByDate.get(dateKey) ?? [];
    scores.push(getMoodScore(entry.mood));
    scoresByDate.set(dateKey, scores);
  });

  const averageFor = (date: Date) => {
    const scores = scoresByDate.get(getLocalDateKey(date));
    return scores && scores.length > 0
      ? scores.reduce((total, score) => total + score, 0) / scores.length
      : null;
  };

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayAverage = averageFor(cursor);
  if (todayAverage !== null && todayAverage < 4) {
    return 0;
  }
  if (todayAverage === null) {
    cursor.setDate(cursor.getDate() - 1);
    if ((averageFor(cursor) ?? 0) < 4) {
      return 0;
    }
  }

  let streak = 0;
  while ((averageFor(cursor) ?? 0) >= 4) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function getPatternSummary(entries: ReflectionEntry[]): string {
  if (entries.length === 0) {
    return "As you keep checking in, gentle patterns may begin to emerge.";
  }

  const tagCounts = new Map<string, number>();
  entries.forEach((entry) => {
    entry.tags.forEach((tag) => {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    });
  });

  const gratitudeEntries = entries.filter((entry) =>
    entry.tags.includes("Grateful"),
  );
  const otherEntries = entries.filter(
    (entry) => !entry.tags.includes("Grateful"),
  );
  const averageMoodScore = (reflections: ReflectionEntry[]) =>
    reflections.reduce(
      (total, entry) => total + getMoodScore(entry.mood),
      0,
    ) / reflections.length;

  if (
    gratitudeEntries.length >= 2 &&
    otherEntries.length > 0 &&
    averageMoodScore(gratitudeEntries) >
      averageMoodScore(otherEntries) + 0.25
  ) {
    return "Your mood scores tended to be gentler on days you noted gratitude. See if that resonates with you.";
  }

  const mostFrequentTag = [...tagCounts.entries()].sort(
    ([tagA, countA], [tagB, countB]) =>
      countB - countA || tagA.localeCompare(tagB),
  )[0];
  if (mostFrequentTag) {
    return `“${mostFrequentTag[0]}” appeared in ${mostFrequentTag[1]} of your reflections. You might gently notice what tends to accompany it.`;
  }
  return "Your check-ins are a pattern all on their own. Keep noticing what feels supportive.";
}

function getDateLabel(date: Date, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options ?? {
    month: "short",
    day: "numeric",
  }).format(date);
}

function getTagBreakdown(entries: ReflectionEntry[]) {
  const counts = new Map<string, number>();
  entries.forEach((entry) => {
    entry.tags.forEach((tag) => {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    });
  });
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag))
    .slice(0, 6);
}

function MoodTrendChart({
  entries,
  now,
}: {
  entries: ReflectionEntry[];
  now: Date;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const trendDays = getTrendDays(entries, now);
  const graphWidth =
    CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
  const graphHeight =
    CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
  const points: ChartPoint[] = trendDays.map((day, index) => ({
    day,
    index,
    x:
      CHART_PADDING.left +
      (index / (DAY_COUNT - 1)) * graphWidth,
    y:
      CHART_PADDING.top +
      ((5 - (day.averageScore ?? 1)) / 4) * graphHeight,
  }));
  const segments: ChartPoint[][] = [];
  let currentSegment: ChartPoint[] = [];
  points.forEach((point) => {
    if (point.day.averageScore === null) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
        currentSegment = [];
      }
      return;
    }
    currentSegment.push(point);
  });
  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  const linePaths = segments.map((segment) =>
    segment
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
      .join(" "),
  );
  const areaPaths = segments
    .filter((segment) => segment.length > 1)
    .map((segment) => {
      const firstPoint = segment[0];
      const lastPoint = segment[segment.length - 1];
      const pathPoints = segment
        .slice(1)
        .map((point) => `L ${point.x} ${point.y}`)
        .join(" ");
      return `M ${firstPoint.x} ${CHART_HEIGHT - CHART_PADDING.bottom} L ${firstPoint.x} ${firstPoint.y} ${pathPoints} L ${lastPoint.x} ${CHART_HEIGHT - CHART_PADDING.bottom} Z`;
    });

  const activePoint =
    activeIndex === null ? null : points[activeIndex] ?? null;
  const activeDateLabel = activePoint
    ? getDateLabel(activePoint.day.date, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "";
  const activeTooltipStyle: CSSProperties | undefined = activePoint
    ? {
        left: `${Math.min(88, Math.max(12, (activePoint.x / CHART_WIDTH) * 100))}%`,
        top: `${(activePoint.y / CHART_HEIGHT) * 100}%`,
      }
    : undefined;

  return (
    <div className="trend-chart">
      <div className="trend-chart-plot">
        <svg
          aria-label="Average daily mood scores over the last 14 days"
          className="trend-chart-svg"
          role="group"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        >
          <defs>
            <linearGradient id="calm-area-gradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#8e82a6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#8e82a6" stopOpacity="0.015" />
            </linearGradient>
          </defs>
          {[5, 4, 3, 2, 1].map((score) => {
            const y =
              CHART_PADDING.top + ((5 - score) / 4) * graphHeight;
            return (
              <g key={score}>
                <line
                  className="chart-grid-line"
                  x1={CHART_PADDING.left}
                  x2={CHART_WIDTH - CHART_PADDING.right}
                  y1={y}
                  y2={y}
                />
                <text
                  className="chart-axis-label"
                  textAnchor="end"
                  x={CHART_PADDING.left - 10}
                  y={y + 3.5}
                >
                  {score}
                </text>
              </g>
            );
          })}
          {areaPaths.map((path, index) => (
            <path
              className="chart-area-path"
              d={path}
              key={`area-${index}`}
            />
          ))}
          {linePaths.map((path, index) => (
            <path
              className="chart-line-path"
              d={path}
              key={`line-${index}`}
            />
          ))}
          {points.map((point) => {
            if (point.day.averageScore === null || !point.day.mood) {
              return null;
            }
            const tooltipLabel = `${getDateLabel(point.day.date, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}: ${point.day.mood}${point.day.notedSleepDebt ? ", Sleep Debt tagged" : ""}`;
            return (
              <g key={point.day.dateKey}>
                <circle
                  aria-label={tooltipLabel}
                  className={`chart-point${activeIndex === point.index ? " chart-point-active" : ""}`}
                  cx={point.x}
                  cy={point.y}
                  onBlur={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(point.index)}
                  onPointerEnter={() => setActiveIndex(point.index)}
                  onPointerLeave={() => setActiveIndex(null)}
                  r={activeIndex === point.index ? 6 : 4}
                  tabIndex={0}
                />
                {point.day.notedSleepDebt && (
                  <circle
                    aria-hidden="true"
                    className="chart-sleep-marker"
                    cx={point.x}
                    cy={CHART_HEIGHT - CHART_PADDING.bottom - 7}
                    r={3}
                  />
                )}
                {point.index % 2 === 0 || point.index === DAY_COUNT - 1 ? (
                  <text
                    className="chart-date-label"
                    textAnchor="middle"
                    x={point.x}
                    y={CHART_HEIGHT - 12}
                  >
                    {getDateLabel(point.day.date, { month: "numeric", day: "numeric" })}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
        {activePoint?.day.mood && (
          <div
            className="chart-tooltip"
            role="tooltip"
            style={activeTooltipStyle}
          >
            <strong>{activeDateLabel}</strong>
            <span>{activePoint.day.mood} mood</span>
            {activePoint.day.notedSleepDebt && (
              <small>Sleep debt tagged</small>
            )}
          </div>
        )}
        {entries.length === 0 && (
          <div className="chart-empty-overlay">
            Add a reflection or load a sample journey to see your trend.
          </div>
        )}
      </div>
      <div className="trend-chart-legend">
        <span>
          <i className="legend-mood-line" aria-hidden="true" />
          Daily mood
        </span>
        <span>
          <i className="legend-sleep-dot" aria-hidden="true" />
          Sleep Debt tag
        </span>
      </div>
      <p className="trend-chart-note">
        Mood uses a 1–5 scale. Hover or focus a point for its date and mood;
        sleep markers show when Sleep Debt was tagged.
      </p>
    </div>
  );
}

export default function InsightsDashboard({
  reportTools,
}: {
  reportTools?: ReactNode;
}) {
  const { unlocked: plusUnlocked } = usePlusStatus();
  const { user } = useAuthSession();
  const {
    entries: savedEntries,
    ready,
    error: storageError,
  } = useSyncExternalStore(
    subscribeToReflections,
    getReflectionSnapshot,
    getServerReflectionSnapshot,
  );
  const { now } = useSyncExternalStore(
    subscribeToCalendar,
    getCalendarSnapshot,
    getServerCalendarSnapshot,
  );
  const [sampleEntries, setSampleEntries] = useState<ReflectionEntry[] | null>(
    null,
  );
  const [dataNotice, setDataNotice] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const usingSampleJourney = sampleEntries !== null;
  const entries = sampleEntries ?? savedEntries;
  const averageCalmScore =
    entries.length > 0
      ? entries.reduce(
          (total, entry) => total + getMoodScore(entry.mood),
          0,
        ) / entries.length
      : null;
  const calmStreak = now ? getCurrentCalmStreak(entries, now) : 0;
  const tagBreakdown = getTagBreakdown(entries);
  const highestTagCount = tagBreakdown[0]?.count ?? 1;
  const patternSummary = getPatternSummary(entries);
  const showCalendarStats = (ready || usingSampleJourney) && now !== null;

  function toggleSampleJourney() {
    setSampleEntries((currentSample) =>
      currentSample === null ? createSampleJourney() : null,
    );
  }

  function exportReflections() {
    setDataNotice(null);
    let downloadUrl: string | null = null;
    try {
      const fileDate = new Date().toISOString().slice(0, 10);
      const file = new Blob([JSON.stringify(savedEntries, null, 2)], {
        type: "application/json",
      });
      downloadUrl = window.URL.createObjectURL(file);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = `stillwater-reflections-${fileDate}.json`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => {
        if (downloadUrl) {
          window.URL.revokeObjectURL(downloadUrl);
        }
      }, 1000);
      setDataNotice({
        message: "Your reflections were exported as a JSON file.",
        isError: false,
      });
    } catch {
      if (downloadUrl) {
        window.URL.revokeObjectURL(downloadUrl);
      }
      setDataNotice({
        message:
          "The export couldn’t be created. Please try again in this browser.",
        isError: true,
      });
    }
  }

  function exportFullCsvReport() {
    setDataNotice(null);
    let downloadUrl: string | null = null;
    try {
      const fileDate = new Date().toISOString().slice(0, 10);
      const rows = [
        [
          "Timestamp",
          "Mood",
          "Tags",
          "Brain dump",
          "Stressful thought",
          "Objective fact",
          "Release",
        ],
        ...savedEntries.map((entry) => [
          entry.timestamp,
          entry.mood,
          entry.tags.join("; "),
          entry.brainDump,
          entry.reframer?.stressfulThought ?? "",
          entry.reframer?.objectiveFact ?? "",
          entry.reframer?.release ?? "",
        ]),
      ];
      const csv = rows
        .map((row) => row.map(escapeCsvCell).join(","))
        .join("\r\n");
      const file = new Blob([csv], { type: "text/csv;charset=utf-8" });
      downloadUrl = window.URL.createObjectURL(file);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = `stillwater-full-report-${fileDate}.csv`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => {
        if (downloadUrl) {
          window.URL.revokeObjectURL(downloadUrl);
        }
      }, 1000);
      setDataNotice({
        message: "Your full reflections report was exported as a CSV file.",
        isError: false,
      });
    } catch {
      if (downloadUrl) {
        window.URL.revokeObjectURL(downloadUrl);
      }
      setDataNotice({
        message:
          "The CSV report couldn’t be created. Please try again in this browser.",
        isError: true,
      });
    }
  }

  function clearSavedReflections() {
    setDataNotice(null);
    if (
      !window.confirm(
        "Clear all saved reflections from this browser? This cannot be undone.",
      )
    ) {
      return;
    }

    try {
      clearReflectionEntries();
      setSampleEntries(null);
      setDataNotice({
        message: "Your saved reflections have been cleared from this browser.",
        isError: false,
      });
    } catch {
      const message =
        "Saved reflections couldn’t be cleared. Check this browser’s storage settings and try again.";
      showReflectionStorageError(message);
      setDataNotice({ message, isError: true });
    }
  }

  return (
    <main className="insights-page page-content">
      <section className="insights-heading" aria-labelledby="insights-title">
        <div className="insights-heading-copy">
          <p className="eyebrow">
            <BarChart3 size={15} strokeWidth={1.8} aria-hidden="true" />
            YOUR REFLECTIONS
          </p>
          <h1 id="insights-title">Insights, at your own pace</h1>
          <p>
            A gentle look at the moments you&apos;ve chosen to notice. Patterns
            are invitations to reflect, not rules to follow.
          </p>
        </div>
        <button
          aria-pressed={usingSampleJourney}
          className={`sample-journey-button${usingSampleJourney ? " sample-journey-button-active" : ""}`}
          onClick={toggleSampleJourney}
          type="button"
        >
          {usingSampleJourney ? (
            <>
              <CalendarDays size={16} aria-hidden="true" />
              Clear Sample Data
            </>
          ) : (
            <>
              <Sparkles size={16} aria-hidden="true" />
              Load Sample Journey
            </>
          )}
        </button>
      </section>

      {storageError && (
        <p className="insights-storage-error" role="alert">
          {storageError} Sample data remains available without changing your
          saved entries.
        </p>
      )}

      {usingSampleJourney && (
        <p className="sample-journey-notice" role="status">
          You&apos;re previewing sample reflections. Your saved entries are
          unchanged.
        </p>
      )}

      <div className="report-capture-area" id="report-capture-area">
        <header className="report-capture-header">
          <Image
            alt=""
            aria-hidden="true"
            className="report-capture-logo"
            height={56}
            src="/stillwater-logo.png"
            unoptimized
            width={56}
          />
          <div className="report-capture-heading">
            <p className="card-kicker">STILLWATER · PERSONAL INSIGHTS</p>
            <h2>Wellness Report</h2>
            <p>
              Prepared for{" "}
              <strong>
                {user?.name ??
                  user?.email ??
                  user?.phone ??
                  "Your private reflection space"}
              </strong>
            </p>
            {usingSampleJourney && (
              <span className="report-sample-label">Sample journey preview</span>
            )}
          </div>
        </header>

        <section aria-label="Reflection summary" className="insights-stats">
        <article className="insight-stat-card">
          <span className="insight-stat-icon insight-stat-icon-blue" aria-hidden="true">
            <CalendarDays size={18} />
          </span>
          <p className="insight-stat-label">Total Reflections</p>
          <p className="insight-stat-value">
            {ready || usingSampleJourney ? entries.length : "—"}
          </p>
          <p className="insight-stat-caption">
            {usingSampleJourney
              ? "A sample two-week journey"
              : "Moments you made time to notice"}
          </p>
        </article>
        <article className="insight-stat-card">
          <span className="insight-stat-icon insight-stat-icon-lavender" aria-hidden="true">
            <Heart size={18} />
          </span>
          <p className="insight-stat-label">Current Calm Streak</p>
          <p className="insight-stat-value">
            {showCalendarStats ? calmStreak : "—"}
            {showCalendarStats ? (
              <span className="insight-stat-unit">
                {calmStreak === 1 ? " day" : " days"}
              </span>
            ) : null}
          </p>
          <p className="insight-stat-caption">Days with a calm or peaceful check-in</p>
        </article>
        <article className="insight-stat-card">
          <span className="insight-stat-icon insight-stat-icon-slate" aria-hidden="true">
            <MoonStar size={18} />
          </span>
          <p className="insight-stat-label">Average Calm Score</p>
          <p className="insight-stat-value">
            {ready || usingSampleJourney
              ? averageCalmScore === null
                ? "—"
                : averageCalmScore.toFixed(1)
              : "—"}
            <span className="insight-stat-unit"> / 5</span>
          </p>
          <p className="insight-stat-caption">Your average mood across reflections</p>
        </article>
      </section>

        <section
        aria-labelledby="trend-heading"
        className="insights-panel trend-panel"
      >
        <div className="insights-panel-heading">
          <div>
            <p className="card-kicker">THE LAST TWO WEEKS</p>
            <h2 id="trend-heading">14-Day Calm &amp; Sleep Trend</h2>
            <p className="panel-subtitle">
              Your daily mood levels, with sleep-debt tags noted along the way.
            </p>
          </div>
          <span className="trend-range-badge">14 days</span>
        </div>
        {(!ready || !now) && !usingSampleJourney ? (
          <p className="dashboard-loading">Loading your reflections…</p>
        ) : (
          now && <MoodTrendChart entries={entries} now={now} />
        )}
      </section>

        <div className="insights-lower-grid">
        <section
          aria-labelledby="tags-heading"
          className="insights-panel tags-panel"
        >
          <div className="insights-panel-heading">
            <div>
              <p className="card-kicker">WHAT SHOWS UP OFTEN</p>
              <h2 id="tags-heading">Recurring Triggers &amp; Emotions</h2>
            </div>
          </div>
          {tagBreakdown.length === 0 ? (
            <p className="insights-empty-copy">
              Tags you choose during a check-in will gather here over time.
            </p>
          ) : (
            <div className="tag-breakdown">
              {tagBreakdown.map(({ tag, count }) => (
                <div className="tag-breakdown-row" key={tag}>
                  <div className="tag-breakdown-label">
                    <span>{tag}</span>
                    <span>
                      {count} {count === 1 ? "time" : "times"}
                    </span>
                  </div>
                  <div
                    aria-label={`${tag}: ${count} reflections`}
                    aria-valuemax={highestTagCount}
                    aria-valuemin={0}
                    aria-valuenow={count}
                    className="tag-breakdown-track"
                    role="progressbar"
                  >
                    <span
                      className="tag-breakdown-fill"
                      style={{
                        width: `${(count / highestTagCount) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="pattern-heading"
          className="pattern-card"
        >
          <span className="pattern-icon" aria-hidden="true">
            <Sparkles size={18} strokeWidth={1.8} />
          </span>
          <p className="card-kicker">A GENTLE PATTERN</p>
          <h2 id="pattern-heading">Something to notice</h2>
          <p className="pattern-copy">{patternSummary}</p>
          <p className="pattern-footnote">
            Only you can decide what feels meaningful.
          </p>
          <ArrowUpRight
            aria-hidden="true"
            className="pattern-decoration"
            size={18}
            strokeWidth={1.7}
          />
        </section>
        </div>
      </div>

      {reportTools}

      <section
        aria-labelledby="privacy-controls-heading"
        className="privacy-controls"
      >
        <div className="privacy-controls-copy">
          <span className="privacy-controls-icon" aria-hidden="true">
            <ShieldCheck size={19} strokeWidth={1.7} />
          </span>
          <div>
            <p className="card-kicker">YOUR DATA, YOUR CHOICE</p>
            <h2 id="privacy-controls-heading">Privacy &amp; Data Controls</h2>
            <p>
              Export a copy of your saved reflections or clear them from this
              browser at any time. Sample journey data is never included.
            </p>
          </div>
        </div>
        <div className="privacy-controls-actions">
          <button
            className="export-data-button"
            disabled={!ready || savedEntries.length === 0}
            onClick={exportReflections}
            type="button"
          >
            <Download size={15} aria-hidden="true" />
            Export JSON
          </button>
          <button
            className="export-data-button"
            disabled={!plusUnlocked || !ready || savedEntries.length === 0}
            onClick={exportFullCsvReport}
            type="button"
          >
            <Download size={15} aria-hidden="true" />
            Export Full CSV Report
          </button>
          <button
            className="clear-data-button"
            disabled={!ready}
            onClick={clearSavedReflections}
            type="button"
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear local data
          </button>
        </div>
        {dataNotice && (
          <p
            className={`privacy-controls-notice${dataNotice.isError ? " privacy-controls-notice-error" : ""}`}
            role={dataNotice.isError ? "alert" : "status"}
          >
            {dataNotice.message}
          </p>
        )}
      </section>
    </main>
  );
}
