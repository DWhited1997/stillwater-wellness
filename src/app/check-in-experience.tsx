"use client";

import {
  Circle,
  CloudLightning,
  Leaf,
  MoonStar,
  Trash2,
  Waves,
  Wind,
} from "lucide-react";
import {
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  REFLECTION_TAGS,
  getReflectionSnapshot,
  getServerReflectionSnapshot,
  showReflectionStorageError,
  subscribeToReflections,
  updateReflectionEntries,
  type Mood,
  type ReframerAnswers,
  type ReflectionEntry,
} from "./reflections";

const MOODS = [
  { label: "Overwhelmed", icon: CloudLightning },
  { label: "Restless", icon: Wind },
  { label: "Steady", icon: Circle },
  { label: "Calm", icon: Waves },
  { label: "Deeply Peaceful", icon: Leaf },
] as const;

const TAG_OPTIONS = REFLECTION_TAGS;

const EMPTY_REFRAMER: ReframerAnswers = {
  stressfulThought: "",
  objectiveFact: "",
  release: "",
};

function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export default function CheckInExperience() {
  const { entries, ready: storageReady, error: storageError, canSave } =
    useSyncExternalStore(
      subscribeToReflections,
      getReflectionSnapshot,
      getServerReflectionSnapshot,
    );
  const [mood, setMood] = useState<Mood | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [brainDump, setBrainDump] = useState("");
  const [reframer, setReframer] =
    useState<ReframerAnswers>(EMPTY_REFRAMER);
  const [notice, setNotice] = useState("");

  function toggleTag(tag: string) {
    setSelectedTags((currentTags) =>
      currentTags.includes(tag)
        ? currentTags.filter((currentTag) => currentTag !== tag)
        : [...currentTags, tag],
    );
    setNotice("");
  }

  function updateReframer(field: keyof ReframerAnswers, value: string) {
    setReframer((currentAnswers) => ({
      ...currentAnswers,
      [field]: value,
    }));
    setNotice("");
  }

  function saveReflection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    if (!mood || !storageReady || !canSave) {
      return;
    }

    const hasReframerAnswers = Object.values(reframer).some(
      (answer) => answer.trim().length > 0,
    );
    const entry: ReflectionEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      mood,
      tags: selectedTags,
      brainDump: brainDump.trim(),
      reframer: hasReframerAnswers
        ? {
            stressfulThought: reframer.stressfulThought.trim(),
            objectiveFact: reframer.objectiveFact.trim(),
            release: reframer.release.trim(),
          }
        : null,
    };
    const updatedEntries = [entry, ...entries];

    try {
      updateReflectionEntries(updatedEntries);
      setMood(null);
      setSelectedTags([]);
      setBrainDump("");
      setReframer(EMPTY_REFRAMER);
      setNotice("Your reflection has been saved in this browser.");
    } catch {
      showReflectionStorageError(
        "This reflection couldn’t be saved. Check your browser’s storage settings and try again.",
      );
    }
  }

  function deleteReflection(id: string) {
    const updatedEntries = entries.filter((entry) => entry.id !== id);
    try {
      updateReflectionEntries(updatedEntries);
      setNotice("Reflection deleted.");
    } catch {
      showReflectionStorageError(
        "This reflection couldn’t be deleted from local storage. Please try again.",
      );
    }
  }

  return (
    <>
      <section className="check-in-card" aria-labelledby="check-in-heading">
        <div className="card-heading">
          <div>
            <div className="card-kicker">
              <span className="kicker-dot" aria-hidden="true" />
              A MOMENT TO CHECK IN
            </div>
            <h2 id="check-in-heading">Evening &amp; Daily Check-In</h2>
          </div>
          <span className="duration-badge">
            <MoonStar size={14} strokeWidth={1.8} aria-hidden="true" />
            Just for you
          </span>
        </div>

        <p className="card-intro">
          Notice how you feel, name what&apos;s here, and let the rest of the day
          settle.
        </p>

        {storageError && (
          <p className="storage-message storage-message-error" role="alert">
            {storageError}
          </p>
        )}

        <form onSubmit={saveReflection}>
          <fieldset className="mood-fieldset">
            <legend className="section-label">
              How settled do you feel right now?
            </legend>
            <div className="mood-selector">
              {MOODS.map(({ label, icon: Icon }, index) => (
                <label
                  className={`mood-option${mood === label ? " mood-option-active" : ""}`}
                  data-mood={label}
                  key={label}
                >
                  <input
                    className="mood-radio"
                    type="radio"
                    name="mood"
                    value={label}
                    checked={mood === label}
                    onChange={() => {
                      setMood(label);
                      setNotice("");
                    }}
                    required={index === 0}
                  />
                  <span className="mood-icon" aria-hidden="true">
                    <Icon size={21} strokeWidth={1.75} />
                  </span>
                  <span className="mood-label">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="tag-fieldset">
            <legend className="section-label">
              What has been with you today?
              <span className="optional-label">Choose any that fit</span>
            </legend>
            <div className="tag-list">
              {TAG_OPTIONS.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    aria-pressed={isSelected}
                    className={`tag-pill${isSelected ? " tag-pill-selected" : ""}${tag === "Grateful" ? " tag-pill-grateful" : ""}`}
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    type="button"
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="brain-dump-field">
            <label className="section-label" htmlFor="brain-dump">
              Quiet brain-dump
              <span className="optional-label">Leave blank if you like</span>
            </label>
            <textarea
              autoComplete="off"
              id="brain-dump"
              onChange={(event) => {
                setBrainDump(event.target.value);
                setNotice("");
              }}
              placeholder="Let your thoughts land here. No need to organize them."
              rows={4}
              value={brainDump}
            />
            <p className="field-note">
              Saved in this browser, separately for each signed-in account.
            </p>
          </div>

          <details className="reframer-section">
            <summary>
              <span className="reframer-summary-icon" aria-hidden="true">
                <Waves size={17} strokeWidth={1.8} />
              </span>
              <span>
                <strong>Gently reframe a stressful thought</strong>
                <small>An optional, three-step reflection</small>
              </span>
            </summary>
            <div className="reframer-prompts">
              <label>
                <span>1. What is the stressful thought?</span>
                <textarea
                  onChange={(event) =>
                    updateReframer("stressfulThought", event.target.value)
                  }
                  placeholder="Write the thought just as it appears."
                  rows={2}
                  value={reframer.stressfulThought}
                />
              </label>
              <label>
                <span>2. What is a gentler, objective fact?</span>
                <textarea
                  onChange={(event) =>
                    updateReframer("objectiveFact", event.target.value)
                  }
                  placeholder="What do you know to be true, without judgment?"
                  rows={2}
                  value={reframer.objectiveFact}
                />
              </label>
              <label>
                <span>
                  3. What is one small thing I can release tonight?
                </span>
                <textarea
                  onChange={(event) =>
                    updateReframer("release", event.target.value)
                  }
                  placeholder="It can be something small."
                  rows={2}
                  value={reframer.release}
                />
              </label>
            </div>
          </details>

          <div className="check-in-actions">
            <p className="privacy-note">
              Your reflections are saved only in this browser.
            </p>
            <button
              className="primary-button"
              disabled={!storageReady || !canSave}
              type="submit"
            >
              Save reflection
            </button>
          </div>
          <p aria-live="polite" className="form-notice" role="status">
            {notice}
          </p>
        </form>
      </section>

      <section
        aria-labelledby="recent-reflections-heading"
        className="recent-reflections"
      >
        <div className="recent-heading">
          <div>
            <p className="card-kicker">YOUR JOURNEY, AT YOUR PACE</p>
            <h2 id="recent-reflections-heading">Recent Reflections</h2>
          </div>
          <span className="reflection-count">
            {entries.length} {entries.length === 1 ? "reflection" : "reflections"}
          </span>
        </div>

        {!storageReady ? (
          <p className="empty-reflections">Finding your saved reflections…</p>
        ) : entries.length === 0 ? (
          <p className="empty-reflections">
            Your reflections will find a home here when you save your first
            check-in.
          </p>
        ) : (
          <div className="reflection-feed">
            {entries.slice(0, 5).map((entry) => {
              const entryMood = MOODS.find(
                (moodOption) => moodOption.label === entry.mood,
              );
              const MoodIcon = entryMood?.icon ?? Circle;
              const timestamp = formatTimestamp(entry.timestamp);

              return (
                <article className="reflection-entry" key={entry.id}>
                  <div className="entry-heading">
                    <div className="entry-mood">
                      <span className="entry-mood-icon" aria-hidden="true">
                        <MoodIcon size={18} strokeWidth={1.8} />
                      </span>
                      <div>
                        <h3>{entry.mood}</h3>
                        <time dateTime={entry.timestamp}>{timestamp}</time>
                      </div>
                    </div>
                    <button
                      aria-label={`Delete reflection from ${timestamp}`}
                      className="delete-entry"
                      disabled={!storageReady}
                      onClick={() => deleteReflection(entry.id)}
                      type="button"
                    >
                      <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </div>

                  {entry.tags.length > 0 && (
                    <div
                      aria-label="Selected feelings and triggers"
                      className="entry-tags"
                    >
                      {entry.tags.map((tag) => (
                        <span className="entry-tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {entry.brainDump && (
                    <p className="entry-thought">{entry.brainDump}</p>
                  )}
                  {entry.reframer && (
                    <details className="saved-reframer">
                      <summary>Thought reframer</summary>
                      <dl>
                        <dt>Stressful thought</dt>
                        <dd>
                          {entry.reframer.stressfulThought || "Not written"}
                        </dd>
                        <dt>Gentler, objective fact</dt>
                        <dd>
                          {entry.reframer.objectiveFact || "Not written"}
                        </dd>
                        <dt>Something to release</dt>
                        <dd>{entry.reframer.release || "Not written"}</dd>
                      </dl>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
