import { Alerts } from "@/components/workspace/Alerts";
import { DeleteAccount } from "@/components/workspace/DeleteAccount";
import { SignOut } from "@/components/workspace/SignOut";
import {
  getDrafts,
  getProfile,
  getPushKey,
  getReceipts,
} from "@/lib/workspace";

export const metadata = { title: "Profile" };
export default async function Page() {
  const [user, gists, receipts, pushKey] = await Promise.all([
    getProfile(),
    getDrafts(),
    getReceipts(),
    getPushKey(),
  ]);
  return (
    <section className="file-content">
      <h1>Personnel file</h1>
      <p>
        {user.displayName} · @{user.username}
      </p>
      <p>{user.aesthetic}</p>
      <Alerts pushKey={pushKey} />
      <SignOut />
      <DeleteAccount
        username={user.username ?? ""}
        gists={gists.map((gist) => gist.id)}
        published={gists.filter((gist) => gist.published).length}
        receipts={receipts.length}
      />
    </section>
  );
}
