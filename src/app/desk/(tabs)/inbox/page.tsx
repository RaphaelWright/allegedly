import { Alerts } from "@/components/workspace/Alerts";
import { Inbox } from "@/components/workspace/Inbox";
import { getInbox, getPushKey } from "@/lib/workspace";

export const metadata = { title: "Inbox" };
export default async function Page() {
  const [inbox, pushKey] = await Promise.all([getInbox(), getPushKey()]);
  return (
    <section className="file-content">
      <h1>Inbox</h1>
      <Alerts pushKey={pushKey} invite />
      <Inbox inbox={inbox} />
    </section>
  );
}
