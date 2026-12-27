import { Inbox } from "@/components/workspace/Inbox";
import { getInbox } from "@/lib/workspace";

export const metadata = { title: "Inbox" };
export default async function Page() {
  const inbox = await getInbox();
  return (
    <section className="file-content">
      <h1>Inbox</h1>
      <Inbox inbox={inbox} />
    </section>
  );
}
