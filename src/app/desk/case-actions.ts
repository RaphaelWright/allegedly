"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  caseInput,
  caseStoryInput,
  clueEdit,
  clueInput,
  messageInput,
  newLink,
  placeInput,
  secretToken,
  stringInput,
} from "@allegedly/contracts";
import { z } from "zod";
import { dropInvite, holdInvite } from "@/lib/case-invite";
import { workspace, WorkspaceError } from "@/lib/workspace";

type Result = { error?: string };
const made = z.object({ id: z.uuid() });
const path = (id: string, ...rest: string[]) =>
  ["cases", z.uuid().parse(id), ...rest].join("/");
const part = (id: string) => z.uuid().parse(id);

/** Say what went wrong in words. Open boards refresh themselves. */
async function attempt<T>(
  work: () => Promise<T>,
  messages: Record<number, string> = {},
): Promise<T | { error: string }> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof WorkspaceError)) throw error;
    return {
      error:
        messages[error.status] ??
        (error.status === 404
          ? "That’s gone from the board. Someone may have just taken it down."
          : "That didn’t go through. Check your connection and try again."),
    };
  }
}
const send = (
  to: string,
  method: string,
  body?: unknown,
  messages?: Record<number, string>,
): Promise<Result> =>
  attempt(async () => {
    await workspace(to, method, body);
    return {};
  }, messages);

export async function openCase(_: string, form: FormData) {
  const input = caseInput.safeParse({ title: form.get("title") });
  if (!input.success) return "Give the case a name first.";
  const result = await attempt(
    async () =>
      made.parse(await (await workspace("cases", "POST", input.data)).json()),
    { 409: "That’s 50 cases. Delete an old one first." },
  );
  if ("error" in result) return result.error;
  redirect("/desk/cases/" + result.id);
}
export async function renameCase(id: string, title: string) {
  const input = caseInput.safeParse({ title });
  if (!input.success) return { error: "Give the case a name first." };
  return send(path(id), "PATCH", input.data);
}
export async function deleteCase(id: string) {
  const result = await send(path(id), "DELETE");
  if (result.error) return result;
  revalidatePath("/desk", "layout");
  redirect("/desk/cases");
}

export async function inviteSquad(
  id: string,
): Promise<{ error: string } | { token: string }> {
  return attempt(async () => {
    const response = await workspace(path(id, "invite"), "POST");
    return {
      token: newLink.pick({ token: true }).parse(await response.json()).token,
    };
  });
}
export async function stopInvite(id: string) {
  return send(path(id, "invite"), "DELETE");
}
/** A link for looking only. The lead can hand it to anyone. */
export async function shareBoard(
  id: string,
): Promise<{ error: string } | { token: string }> {
  return attempt(async () => {
    const response = await workspace(path(id, "view"), "POST");
    return {
      token: newLink.pick({ token: true }).parse(await response.json()).token,
    };
  });
}
export async function unshareBoard(id: string) {
  return send(path(id, "view"), "DELETE");
}
export async function dismissMember(id: string, member: string) {
  return send(path(id, "members", part(member)), "DELETE");
}
export async function leaveCase(id: string, me: string) {
  const result = await send(path(id, "members", part(me)), "DELETE");
  if (result.error) return result;
  revalidatePath("/desk", "layout");
  redirect("/desk/cases");
}

export async function pinClue(
  id: string,
  input: z.input<typeof clueInput>,
): Promise<Result> {
  const parsed = clueInput.safeParse(input);
  if (!parsed.success) return { error: "Fill in the clue first." };
  return send(path(id, "clues"), "POST", parsed.data, {
    400: "That file isn’t available any more. Pick another.",
    409: "This board is full at 100 clues. Take some down first.",
  });
}
export async function editClue(
  id: string,
  clue: string,
  input: z.infer<typeof clueEdit>,
): Promise<Result> {
  const parsed = clueEdit.safeParse(input);
  if (!parsed.success) return { error: "Check the clue and its date." };
  return send(path(id, "clues", part(clue)), "PATCH", parsed.data, {
    400: "Fill in the clue first.",
  });
}
export async function placeClue(
  id: string,
  clue: string,
  place: z.infer<typeof placeInput>,
) {
  return send(
    path(id, "clues", part(clue), "place"),
    "PUT",
    placeInput.parse(place),
  );
}
export async function unpinClue(id: string, clue: string) {
  return send(path(id, "clues", part(clue)), "DELETE");
}
export async function tieString(
  id: string,
  input: z.input<typeof stringInput>,
) {
  return send(path(id, "strings"), "PUT", stringInput.parse(input), {
    409: "This board is out of string. Cut one first.",
  });
}
export async function cutString(id: string, string: string) {
  return send(path(id, "strings", part(string)), "DELETE");
}
export async function sayInCase(id: string, text: string): Promise<Result> {
  const input = messageInput.safeParse({ text });
  if (!input.success) return { error: "Write something first." };
  return send(path(id, "messages"), "POST", input.data, {
    429: "Slow down, bestie. Try again in a minute.",
  });
}
export async function unsayInCase(id: string, message: string) {
  return send(path(id, "messages", part(message)), "DELETE");
}

export async function caseToGist(
  id: string,
  input: z.infer<typeof caseStoryInput>,
): Promise<{ error: string } | { id: string }> {
  const parsed = caseStoryInput.safeParse(input);
  if (!parsed.success) return { error: "Pick at least one clue." };
  const result = await attempt(
    async () =>
      made.parse(
        await (await workspace(path(id, "story"), "POST", parsed.data)).json(),
      ),
    {
      400: "That’s too long for one gist. Leave a few clues out.",
      409: "The board just changed, or your Receipts are full. Check both and try again.",
    },
  );
  if (!("error" in result)) revalidatePath("/desk", "layout");
  return result;
}

/** Keep the invite while they sign in, then the Desk brings them back to it. */
export async function signInToJoin(form: FormData) {
  await holdInvite(String(form.get("token")));
  redirect("/sign-in");
}
export async function joinCase(_: string, form: FormData) {
  const token = secretToken.parse(form.get("token"));
  const result = await attempt(
    async () =>
      made.parse(
        await (await workspace("cases/invite/join", "POST", { token })).json(),
      ),
    {
      404: "This invite just stopped working. Ask for a new one.",
      409: "This squad is full. Ask the lead to make room.",
    },
  );
  if ("error" in result) return result.error;
  await dropInvite();
  revalidatePath("/desk", "layout");
  redirect("/desk/cases/" + result.id);
}
export async function declineCase() {
  await dropInvite();
  redirect("/desk");
}
