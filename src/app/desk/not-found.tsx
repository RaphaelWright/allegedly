import { Icon } from "@/components/Icon";
export default function NotFound() {
  return (
    <main className="workstation">
      <h1>That file isn’t here.</h1>
      <p>It may have been deleted, or it belongs to someone else.</p>
      <a className="button" href="/desk">
        Back to my Desk
        <Icon name="out" />
      </a>
    </main>
  );
}
