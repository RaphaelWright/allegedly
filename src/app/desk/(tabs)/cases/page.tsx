import Link from "next/link";
import { Icon } from "@/components/Icon";
import { HouseRules } from "@/features/cases/HouseRules";
import { NewCase } from "@/features/cases/NewCase";
import { getCases } from "@/lib/workspace";
import "@/features/cases/cases.css";

export const metadata = { title: "Detective Mode" };
const many = (n: number, one: string) => n + " " + one + (n === 1 ? "" : "S");

export default async function Page() {
  const cases = await getCases();
  return (
    <section className="file-content case-files">
      <h1>Something isn’t adding up.</h1>
      <p>
        Pin what you know, tie the clues together and bring the girls in. When
        it all makes sense, turn it into a gist.
      </p>
      <NewCase />
      <HouseRules />
      <h2>Open cases</h2>
      {!cases && (
        <p role="alert">Your cases didn’t load. Try again in a minute.</p>
      )}
      {cases?.length === 0 && <p>No open cases. Suspiciously peaceful.</p>}
      {cases?.map((file) => (
        <article className="draft-card" key={file.id}>
          <Link href={"/desk/cases/" + file.id}>
            <strong>{file.title}</strong>
            <small>
              {many(file.clues, "CLUE")} ·{" "}
              {file.members > 1 ? file.members + " ON THE CASE" : "JUST YOU"}
              {file.news > 0 && <b className="case-news">{file.news} NEW</b>}
            </small>
            <span aria-hidden="true">
              <Icon name="right" alone />
            </span>
          </Link>
        </article>
      ))}
    </section>
  );
}
