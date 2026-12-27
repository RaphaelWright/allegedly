import Link from "next/link";
import { AuthPage } from "@/components/workspace/AuthPage";
import { Forget } from "@/components/workspace/Forget";

export const metadata = { title: "Goodbye · Allegedly." };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ left?: string }>;
}) {
  const unfinished = (await searchParams).left === "sign-in";
  return (
    <AuthPage
      label="CASE CLOSED"
      title="We never met."
      note={
        unfinished
          ? "Your gists, links and receipts are deleted, but we couldn’t remove your sign-in. Sign in once more and we’ll finish the job."
          : "Your account, gists and links are deleted. Pictures and voice notes are cleared from storage over the next few minutes."
      }
      footer={
        unfinished ? (
          <a className="text-link" href="/sign-in">
            Sign in to finish
          </a>
        ) : (
          <Link className="text-link" href="/">
            Back to the front page
          </Link>
        )
      }
    >
      <Forget />
    </AuthPage>
  );
}
