import { Icon } from "@/components/Icon";
import { redirect } from "next/navigation";
import { readStory } from "@allegedly/contracts";
import { viewReceipt } from "@/app/desk/receipt-actions";
import { Wordmark } from "@/components/Brand";
import { StoryPlayer } from "@/features/story/StoryPlayer";
import { getDraft } from "@/lib/workspace";
import "../../workspace.css";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const draft = await getDraft((await params).id);
  const edit = "/desk/gists/" + draft.id + "/spill";
  if (!draft.document) redirect(edit);
  return (
    <main className="workstation">
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <a className="text-link" href={"/desk/gists/" + draft.id + "/edit"}>
          Edit the slides
        </a>
      </header>
      <h1 className="sr-only">{draft.title}</h1>
      <StoryPlayer story={readStory(draft.document)} load={viewReceipt} />
      <p className="preview-note">
        This is your draft. Only you can see this preview, and votes here aren’t
        counted.
      </p>
      <p className="preview-note">
        <a className="button" href={"/desk/gists/" + draft.id + "/share"}>
          Summon the girls
          <Icon name="out" />
        </a>
      </p>
      <p className="preview-note">
        <a className="text-link" href={edit}>
          {draft.brief ? "Back to my gistboard" : "Use the gistboard instead"}
        </a>
      </p>
    </main>
  );
}
