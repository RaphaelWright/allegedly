import Link from "next/link";
import { Icon } from "@/components/Icon";
import { GistCard } from "@/components/workspace/GistCard";
import { getDrafts } from "@/lib/workspace";

export const metadata = { title: "My Gists" };
export default async function Page() {
  const gists = (await getDrafts()).filter((gist) => gist.published);
  return (
    <section className="file-content">
      <h1>My Gists</h1>
      {gists.map((gist) => (
        <GistCard key={gist.id} gist={gist} />
      ))}
      {!gists.length && (
        <p>
          Nothing published yet. Open a draft and summon the girls when it’s
          ready.{" "}
          <Link className="text-link" href="/desk/drafts">
            See my drafts
            <Icon name="out" />
          </Link>
        </p>
      )}
    </section>
  );
}
