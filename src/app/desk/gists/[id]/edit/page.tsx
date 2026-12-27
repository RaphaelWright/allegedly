import { redirect } from "next/navigation";
import { readStory, receipt } from "@allegedly/contracts";
import { Editor } from "@/features/editor/Editor";
import { getDraft, workspace } from "@/lib/workspace";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const draft = await getDraft((await params).id);
  if (!draft.document) redirect("/desk/gists/" + draft.id + "/spill");
  const receipts = receipt
    .array()
    .parse(await (await workspace("receipts")).json());
  return (
    <Editor
      id={draft.id}
      title={draft.title}
      story={readStory(draft.document)}
      revision={draft.revision}
      receipts={receipts.map(({ id, label, kind }) => ({ id, label, kind }))}
    />
  );
}
