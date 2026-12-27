import Link from "next/link";
import { Icon } from "@/components/Icon";
import { GistCard } from "@/components/workspace/GistCard";
import { getDrafts } from "@/lib/workspace";

export const metadata = { title: "Drafts" };
export default async function Page() {
  const drafts = (await getDrafts()).filter((gist) => !gist.published);
  return (
    <section className="file-content">
      <h1>Drafts</h1>
      {drafts.map((gist) => (
        <GistCard key={gist.id} gist={gist} />
      ))}
      {!drafts.length && (
        <p>
          Life’s been peaceful lately?{" "}
          <Link className="text-link" href="/desk/spill">
            Start a draft
            <Icon name="out" />
          </Link>
        </p>
      )}
    </section>
  );
}
