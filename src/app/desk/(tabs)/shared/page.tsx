import { Shared } from "@/components/workspace/Shared";
import { getShared } from "@/lib/workspace";

export const metadata = { title: "Shared With Me" };
export default async function Page() {
  const items = await getShared();
  return (
    <section className="file-content">
      <h1>Shared With Me</h1>
      <Shared items={items} />
    </section>
  );
}
