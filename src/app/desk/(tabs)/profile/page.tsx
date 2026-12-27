import { logout } from "@/app/desk/actions";
import { DeleteAccount } from "@/components/workspace/DeleteAccount";
import { getDrafts, getProfile, getReceipts } from "@/lib/workspace";

export const metadata = { title: "Profile" };
export default async function Page() {
  const [user, gists, receipts] = await Promise.all([
    getProfile(),
    getDrafts(),
    getReceipts(),
  ]);
  return (
    <section className="file-content">
      <h1>Personnel file</h1>
      <p>
        {user.displayName} · @{user.username}
      </p>
      <p>{user.aesthetic}</p>
      <form action={logout}>
        <button className="text-link">Sign out</button>
      </form>
      <DeleteAccount
        username={user.username ?? ""}
        gists={gists.map((gist) => gist.id)}
        published={gists.filter((gist) => gist.published).length}
        receipts={receipts.length}
      />
    </section>
  );
}
