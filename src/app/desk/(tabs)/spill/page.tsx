import { SubmitButton } from "@/components/workspace/SubmitButton";
import Link from "next/link";
import { aesthetics, templateGuide } from "@allegedly/contracts";
import { saveDraft } from "@/app/desk/actions";
import { Icon } from "@/components/Icon";
import { getProfile } from "@/lib/workspace";

export const metadata = { title: "New gist" };
const starts = [
  [
    "board",
    "Help me tell it",
    "Add what happened, bit by bit. We make the slides.",
  ],
  ["outline", "Start from a template", "Choose a format and fill in its three story beats."],
  [
    "scratch",
    "Start from scratch",
    "A cover, a blank slide and all the tools.",
  ],
] as const;

export default async function Page() {
  const { aesthetic } = await getProfile();
  const usual = aesthetics.find((name) => name === aesthetic) ?? aesthetics[0];
  return (
    <section className="file-content spill">
      <h1>What are we calling this situation?</h1>
      <form action={saveDraft} className="spill-start">
        <label>
          Gist title
          <input name="title" maxLength={120} required />
        </label>
        <fieldset>
          <legend>How are we telling it?</legend>
          {starts.map(([value, name, about], i) => (
            <label key={value} className="spill-look">
              <input
                type="radio"
                name="start"
                value={value}
                defaultChecked={!i}
              />
              <span>
                <b>{name}</b>
                <br />
                {about}
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="spill-looks">
          <legend>Pick a look</legend>
          {aesthetics.map((name) => (
            <label key={name} className="spill-look" data-look={name}>
              <input
                type="radio"
                name="template"
                value={name}
                defaultChecked={name === usual}
              />
              <span>
                <b>{name}</b>
                <br />
                {templateGuide[name].purpose}
              </span>
            </label>
          ))}
        </fieldset>
        <SubmitButton className="button" pendingLabel="Creating your draft…">
          Start a draft
          <Icon name="out" />
        </SubmitButton>
      </form>
      <p>
        Still working out what happened?{" "}
        <Link className="text-link" href="/desk/cases">
          Open a case
          <Icon name="out" />
        </Link>
      </p>
    </section>
  );
}
