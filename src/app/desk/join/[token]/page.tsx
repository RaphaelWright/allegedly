import { SubmitButton } from "@/components/workspace/SubmitButton";
import { redirect } from "next/navigation";
import { secretToken } from "@allegedly/contracts";
import { declineCase, signInToJoin } from "@/app/desk/case-actions";
import { Wordmark } from "@/components/Brand";
import { HouseRules } from "@/features/cases/HouseRules";
import { JoinCase } from "@/features/cases/JoinCase";
import { friendToken } from "@/lib/guest";
import { getInvite, getProfile } from "@/lib/workspace";
import "../../workspace.css";
import "@/features/cases/cases.css";

export const metadata = {
  title: "You’ve been summoned · Allegedly.",
  description: "Something isn’t adding up, and your friend wants backup.",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const valid = secretToken.safeParse(token).success;
  const member =
    valid && (await friendToken()) && (await getProfile()).username;
  // Signed out, the page says nothing about the case, even whether it exists.
  const invite = member ? await getInvite(token) : null;
  if (invite?.joined) redirect("/desk/cases/" + invite.id);
  return (
    <main className="workstation intake">
      <header className="station-head">
        <Wordmark />
      </header>
      {invite ? (
        <section className="paper-sheet">
          <h1>You’re needed on a case.</h1>
          <p>
            <b>{invite.lead}</b> wants your help with
            <b className="case-name">{invite.title}</b>
          </p>
          <p>
            Everyone on the case sees your display name, your messages and what
            you pin. {invite.lead} can turn the board into a gist, with copies
            of your pictures and voice notes, or share a link that lets anyone
            see the clues without names or the chat.
          </p>
          <HouseRules />
          <JoinCase token={token} />
          <form action={declineCase}>
            <SubmitButton className="text-link" pendingLabel="Closing invitation…">Not this time</SubmitButton>
          </form>
        </section>
      ) : valid && !member ? (
        <section className="paper-sheet">
          <h1>You’ve been summoned.</h1>
          <p>
            A friend wants you on a case. Sign in or make an account, and we’ll
            bring you straight back here.
          </p>
          <form action={signInToJoin}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton className="button" pendingLabel="Opening sign-in…">Sign in to join</SubmitButton>
          </form>
        </section>
      ) : (
        <section className="paper-sheet">
          <h1>This invite has gone cold.</h1>
          <p>It expired or was replaced. Ask your friend for a new one.</p>
          <form action={declineCase}>
            <SubmitButton className="button" pendingLabel="Opening your Desk…">Back to my Desk</SubmitButton>
          </form>
        </section>
      )}
    </main>
  );
}
