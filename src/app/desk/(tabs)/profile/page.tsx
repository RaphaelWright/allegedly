import { Alerts } from "@/components/workspace/Alerts";
import { DeleteAccount } from "@/components/workspace/DeleteAccount";
import { PersonnelFile } from "@/components/workspace/PersonnelFile";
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
  const published = gists.filter((gist) => gist.published).length;
  return (
    <section className="file-content">
      <h1>Personnel file</h1>
      <PersonnelFile
        displayName={user.displayName}
        username={user.username}
        aesthetic={user.aesthetic}
        avatar={user.avatar}
        published={published}
        drafts={gists.length - published}
        receipts={receipts.length}
      />
      <Alerts pushKey={pushKey} />
      <div className="staff-exit">
        <SignOut />
        <DeleteAccount
          username={user.username ?? ""}
          gists={gists.map((gist) => gist.id)}
          published={published}
          receipts={receipts.length}
        />
      </div>
    </section>
  );
}
