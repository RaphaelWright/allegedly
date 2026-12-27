import { aesthetics, receipt } from "@allegedly/contracts";
import { Wordmark } from "@/components/Brand";
import { Spill } from "@/components/workspace/Spill";
import { getDraft, getProfile, workspace } from "@/lib/workspace";
import "../../../workspace.css";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const draft = await getDraft((await params).id);
  const [user, response] = await Promise.all([
    getProfile(),
    workspace("receipts"),
  ]);
  const receipts = receipt.array().parse(await response.json());
  return (
    <main className="workstation intake">
      <header className="station-head">
        <a href="/desk" aria-label="Back to my Desk">
          <Wordmark />
        </a>
        <a className="text-link" href="/desk?folder=drafts">
          Finish later
        </a>
      </header>
      <Spill
        id={draft.id}
        title={draft.title}
        saved={draft.revision}
        hasStory={Boolean(draft.document)}
        edited={draft.edited}
        receipts={receipts.map(({ id, label }) => ({ id, label }))}
        startAt={
          draft.brief?.background ? "review" : draft.brief ? "cast" : "template"
        }
        initial={
          draft.brief ?? {
            template:
              aesthetics.find((name) => name === user.aesthetic) ??
              aesthetics[0],
            cast: [],
            background: "",
            receipts: [],
            twist: "",
            question: "",
            options: [],
          }
        }
      />
    </main>
  );
}
