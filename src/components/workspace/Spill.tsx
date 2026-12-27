"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { aesthetics, type SpillBrief } from "@allegedly/contracts";
import { generateGist, saveBrief } from "@/app/desk/story-actions";
import { MarkReceipt } from "./MarkReceipt";
import { uploadReceipt } from "./upload";

const headings = [
  "How dramatic are we being?",
  "Who’s involved?",
  "Give us some context.",
  "Let’s see the receipts.",
  "Please tell me there’s more.",
  "What do you want the girls to say?",
  "Ready for the presentation?",
];
const looks: Record<SpillBrief["template"], string> = {
  Classified: "Manila folders, stamps and evidence.",
  "Hot Off The Press": "Tabloid headlines and flash photography.",
  "Dear Diary": "Lined paper, tape and a sealed envelope.",
};
const review = 6;
const errors = {
  conflict:
    "This draft changed in another tab or device. Reload to see the latest answers.",
  invalid: "Something isn’t adding up. Check this step and try again.",
  failed: "Couldn’t save. Check your connection and try again.",
};

export function Spill({
  id,
  title,
  initial,
  saved,
  startAt,
  receipts,
  hasStory,
  edited,
}: {
  id: string;
  title: string;
  initial: SpillBrief;
  saved: number;
  startAt: "template" | "cast" | "review";
  receipts: { id: string; label: string }[];
  hasStory: boolean;
  /** Slides were changed in the editor since they were last built. */
  edited: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState({ template: 0, cast: 1, review }[startAt]);
  // Set when one answer is being changed from the review step.
  const [single, setSingle] = useState(false);
  const [brief, setBrief] = useState(initial);
  const [revision, setRevision] = useState(saved);
  const [files, setFiles] = useState(receipts);
  const [marking, setMarking] = useState<string | null>(null);
  const [marked, setMarked] = useState("");
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const change = (part: Partial<SpillBrief>) => {
    setBrief((b) => ({ ...b, ...part }));
    setDirty(true);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (step === review) {
        const result = await generateGist(id, revision);
        if (result) setError(errors[result.error]);
        else router.push("/desk/gists/" + id);
        return;
      }
      if (dirty) {
        const clean = {
          ...brief,
          cast: brief.cast.filter((c) => c.name.trim()),
          options: brief.options.filter((o) => o.trim()),
        };
        const result = await saveBrief(id, revision, clean);
        if ("error" in result) return setError(errors[result.error]);
        setRevision(result.revision);
        setBrief(clean);
        setDirty(false);
      }
      setStep(single ? review : step + 1);
      setSingle(false);
      window.scrollTo({ top: 0 });
    } catch {
      setError(errors.failed);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    const result = await uploadReceipt(file);
    setBusy(false);
    if ("error" in result) return setError(result.error ?? errors.failed);
    setFiles((all) => [result, ...all]);
    change({
      receipts: [...brief.receipts, { assetId: result.id, caption: "" }],
    });
  }
  const summary = [
    brief.template,
    brief.cast.map((c) => c.name).join(", ") || "Nobody named",
    brief.background || "Needed before we can build slides",
    brief.receipts.length + " attached",
    brief.twist || "No plot twist",
    brief.options.length > 1
      ? brief.options.join(" / ")
      : "No vote. Add two options to include one",
  ];
  return (
    <form
      className="paper-sheet spill"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <small>
        QUICK SPILL · 0{step + 2} / 08 · {title}
      </small>
      <h1 key={step}>{headings[step]}</h1>
      {step === 0 && (
        <fieldset>
          <legend className="sr-only">Template</legend>
          {aesthetics.map((name) => (
            <label key={name} className="spill-look" data-look={name}>
              <input
                type="radio"
                name="template"
                checked={brief.template === name}
                onChange={() => change({ template: name })}
              />
              <span>
                <b>{name}</b>
                <br />
                {looks[name]}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {step === 1 && (
        <>
          <p>Nicknames work best. Skip this if nobody needs an introduction.</p>
          {brief.cast.map((person, i) => {
            const edit = (part: Partial<typeof person>) =>
              change({
                cast: brief.cast.map((c, n) =>
                  n === i ? { ...c, ...part } : c,
                ),
              });
            return (
              <fieldset key={i} className="spill-row">
                <legend>Person {i + 1}</legend>
                <label>
                  Name
                  <input
                    maxLength={40}
                    value={person.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  Role in the drama
                  <input
                    maxLength={60}
                    placeholder="The alleged cousin"
                    value={person.role}
                    onChange={(e) => edit({ role: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="text-link"
                  aria-label={"Remove person " + (i + 1)}
                  onClick={() =>
                    change({ cast: brief.cast.filter((_, n) => n !== i) })
                  }
                >
                  Remove
                </button>
              </fieldset>
            );
          })}
          {brief.cast.length < 6 && (
            <button
              type="button"
              className="text-link"
              onClick={() =>
                change({ cast: [...brief.cast, { name: "", role: "" }] })
              }
            >
              + Add someone
            </button>
          )}
        </>
      )}
      {step === 2 && (
        <label>
          What happened?
          <textarea
            required
            rows={8}
            maxLength={1500}
            value={brief.background}
            onChange={(e) => change({ background: e.target.value })}
          />
          <small>{brief.background.length} / 1500</small>
        </label>
      )}
      {step === 3 && (
        <>
          <p>Up to six images. Cover names and numbers once they’re added.</p>
          <p role="status">{marked}</p>
          <label>
            Add an image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || brief.receipts.length >= 6}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <div className="spill-files">
            {files.map((file) => {
              const used = brief.receipts.find((r) => r.assetId === file.id);
              return (
                <div key={file.id}>
                  <label className="spill-check">
                    <input
                      type="checkbox"
                      checked={Boolean(used)}
                      disabled={!used && brief.receipts.length >= 6}
                      onChange={() =>
                        change({
                          receipts: used
                            ? brief.receipts.filter((r) => r !== used)
                            : [
                                ...brief.receipts,
                                { assetId: file.id, caption: "" },
                              ],
                        })
                      }
                    />
                    <span>{file.label}</span>
                  </label>
                  {used && (
                    <label>
                      Caption for {file.label}
                      <input
                        maxLength={120}
                        value={used.caption}
                        onChange={(e) =>
                          change({
                            receipts: brief.receipts.map((r) =>
                              r === used
                                ? { ...r, caption: e.target.value }
                                : r,
                            ),
                          })
                        }
                      />
                    </label>
                  )}
                  {used && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setMarking(file.id)}
                    >
                      Crop or cover {file.label}
                    </button>
                  )}
                  {marking === file.id && (
                    <MarkReceipt
                      id={file.id}
                      label={file.label}
                      onClose={() => setMarking(null)}
                      onDone={(_, done) => {
                        setMarking(null);
                        setMarked(done);
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      {step === 4 && (
        <label>
          The plot twist (hidden until they reveal it)
          <textarea
            rows={5}
            maxLength={400}
            value={brief.twist}
            onChange={(e) => change({ twist: e.target.value })}
          />
        </label>
      )}
      {step === 5 && (
        <>
          <label>
            Your question
            <input
              maxLength={120}
              placeholder="What are we doing?"
              value={brief.question}
              onChange={(e) => change({ question: e.target.value })}
            />
          </label>
          {[0, 1, 2, 3].map((i) => (
            <label key={i}>
              Option {i + 1}
              <input
                maxLength={60}
                value={brief.options[i] ?? ""}
                onChange={(e) =>
                  change({
                    options: Array.from(
                      { length: Math.max(brief.options.length, i + 1) },
                      (_, n) =>
                        n === i ? e.target.value : (brief.options[n] ?? ""),
                    ),
                  })
                }
              />
            </label>
          ))}
        </>
      )}
      {step === review && (
        <dl>
          {headings.slice(0, review).map((heading, i) => (
            <div key={heading}>
              <dt>{heading}</dt>
              <dd>{summary[i]}</dd>
              <dd>
                <button
                  type="button"
                  className="text-link"
                  aria-label={"Change: " + heading}
                  onClick={() => {
                    setSingle(true);
                    setStep(i);
                  }}
                >
                  Change
                </button>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {step === review && edited && (
        <label className="spill-check">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => setReplace(e.target.checked)}
          />
          <span>
            Rebuilding makes new slides from these answers. Replace the ones I
            edited by hand.
          </span>
        </label>
      )}
      <p role="alert">{error}</p>
      <div className="spill-actions">
        {step > 0 && (
          <button
            type="button"
            className="text-link"
            disabled={busy}
            onClick={() => {
              setStep(single ? review : step - 1);
              setSingle(false);
            }}
          >
            <Icon name="left" lead />
            Back
          </button>
        )}
        <button
          className="button"
          disabled={
            busy ||
            (step === review && (!brief.background || (edited && !replace)))
          }
        >
          {busy
            ? "Filing…"
            : step < review
              ? single
                ? "Save change"
                : "Next"
              : hasStory
                ? "Rebuild my slides"
                : "Make it dramatic"}
          {!busy && <Icon name="out" />}
        </button>
      </div>
    </form>
  );
}
