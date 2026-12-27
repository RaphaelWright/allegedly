import { logout } from "@/app/desk/actions";
import { getProfile } from "@/lib/workspace";

export const metadata = { title: "Profile" };
export default async function Page() {
  const user = await getProfile();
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
    </section>
  );
}
