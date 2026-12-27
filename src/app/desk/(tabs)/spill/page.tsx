import { saveDraft } from "@/app/desk/actions";
import { Icon } from "@/components/Icon";

export const metadata = { title: "New gist" };
export default function Page() {
  return (
    <section className="file-content">
      <h1>What are we calling this situation?</h1>
      <form action={saveDraft}>
        <label>
          Gist title
          <input name="title" maxLength={120} required />
        </label>
        <button className="button">
          Start a draft
          <Icon name="out" />
        </button>
      </form>
    </section>
  );
}
