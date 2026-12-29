"use server";
import { revalidatePath } from "next/cache";
import {
  filedLeak,
  guestInput,
  leakInput,
  linkInput,
  linkSettings,
  newLink,
  replyInput,
} from "@allegedly/contracts";
import { z } from "zod";
import { legal } from "@/app/(legal)/legal";
import { reportEmail, reportUrl, sendEmail } from "@/lib/email";
import { workspace, WorkspaceError } from "@/lib/workspace";

type Result = { error?: string };
const gist = (id: string) => "drafts/" + z.uuid().parse(id);
const takenDown =
  "We took this story down, so it can’t be published or shared.";
const failed = "That didn’t go through. Check your connection and try again.";

/** Run one sharing change, then refresh every page that shows its result. */
async function change<T>(
  work: () => Promise<T>,
  messages: Record<number, string>,
): Promise<T | { error: string }> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof WorkspaceError)
      return { error: messages[error.status] ?? failed };
    throw error;
  } finally {
    revalidatePath("/desk", "layout");
  }
}
export async function publishGist(
  id: string,
  revision: number,
): Promise<Result> {
  return change(
    async () => {
      await workspace(gist(id) + "/publish", "POST", { revision });
      return {};
    },
    {
      403: takenDown,
      409: "This draft changed in another tab. Check it, then try again.",
    },
  );
}
export async function unpublishGist(id: string): Promise<Result> {
  return change(async () => {
    await workspace(gist(id) + "/publish", "DELETE");
    return {};
  }, {});
}
export async function createLink(
  id: string,
  input: z.infer<typeof linkInput>,
): Promise<{ error: string } | { token: string }> {
  const parsed = linkInput.safeParse(input);
  if (!parsed.success)
    return { error: "Name the link, and use 4 to 8 digits for the PIN." };
  return change(
    async () => {
      const response = await workspace(
        gist(id) + "/links",
        "POST",
        parsed.data,
      );
      return { token: newLink.parse(await response.json()).token };
    },
    {
      400: "Publish this gist first.",
      403: takenDown,
      409: "That’s 20 working links. Turn one off before adding another.",
    },
  );
}
export async function changeLink(
  id: string,
  link: string,
  input: z.infer<typeof linkSettings>,
): Promise<Result> {
  return change(async () => {
    await workspace(
      gist(id) + "/links/" + z.uuid().parse(link),
      "PATCH",
      linkSettings.parse(input),
    );
    return {};
  }, {});
}
export async function changeGuest(
  id: string,
  guest: string,
  status: z.infer<typeof guestInput>["status"],
): Promise<Result> {
  return change(
    async () => {
      await workspace(
        gist(id) + "/guests/" + z.uuid().parse(guest),
        "PUT",
        guestInput.parse({ status }),
      );
      return {};
    },
    { 404: "That guest has already gone." },
  );
}
export async function turnOffLink(id: string, link: string): Promise<Result> {
  return change(async () => {
    await workspace(gist(id) + "/links/" + z.uuid().parse(link), "DELETE");
    return {};
  }, {});
}
/** Tell the admins a copy got out, and the creator whose copy it was. */
export async function reportLeak(
  id: string,
  input: z.input<typeof leakInput>,
): Promise<{ error: string } | { guest: z.infer<typeof filedLeak>["guest"] }> {
  const parsed = leakInput.safeParse(input);
  if (!parsed.success) {
    const wrong = parsed.error.issues[0]?.path[0];
    return {
      error:
        wrong === "code"
          ? "That code should be 8 letters and numbers, like 1A2B-3C4D. Leave it empty if you can’t read it."
          : wrong === "email"
            ? "Check the email address, or leave it empty."
            : "Say where you saw it first.",
    };
  }
  const result = await change(
    async () =>
      filedLeak.parse(
        await (await workspace(gist(id) + "/leaks", "POST", parsed.data)).json(),
      ),
    {
      404: "That story has been deleted.",
      409: "This story was never published, so nobody has a copy.",
      429: "That’s five reports about this story today, and we have them all. If there’s more, email us.",
    },
  );
  if ("error" in result) return result;
  // The report is already saved, and sendEmail never throws.
  await sendEmail(
    legal.contact,
    reportEmail(
      "a creator says a copy of their story got out",
      reportUrl(result.id),
    ),
    {
      origin: process.env.SITE_URL || "http://localhost:3000",
      once: "report/" + result.id,
    },
  );
  return { guest: result.guest };
}
export async function deleteComment(form: FormData) {
  const comment = z.uuid().parse(form.get("comment"));
  try {
    await workspace(
      gist(String(form.get("gist"))) + "/comments/" + comment,
      "DELETE",
    );
  } catch (error) {
    // Its author may have deleted it first.
    if (!(error instanceof WorkspaceError && error.status === 404)) throw error;
  }
  revalidatePath("/desk", "layout");
}
export async function replyToComment(
  id: string,
  comment: string,
  _: Result,
  form: FormData,
): Promise<Result & { sent?: number }> {
  const parsed = replyInput.safeParse({ text: form.get("text") });
  if (!parsed.success) return { error: "Write something first." };
  return change(
    async () => {
      await workspace(
        gist(id) + "/comments/" + z.uuid().parse(comment) + "/replies",
        "POST",
        parsed.data,
      );
      return { sent: Date.now() };
    },
    {
      409: "That link is closed or has comments off, so nobody could read it.",
      410: "That comment was just deleted.",
      429: "Slow down, bestie. Try again in a minute.",
    },
  );
}
/** Remove whoever wrote a comment, along with everything else they left. */
export async function removeCommenter(form: FormData) {
  const result = await changeGuest(
    String(form.get("gist")),
    String(form.get("guest")),
    "removed",
  );
  if (result.error) throw new Error("Guest could not be removed");
}
