import { Receipts } from "@/components/workspace/Receipts";
import { getReceipts } from "@/lib/workspace";

export const metadata = { title: "Receipts" };
export default async function Page() {
  const items = await getReceipts();
  return (
    <section className="file-content">
      <h1>Receipts</h1>
      <Receipts items={items} />
    </section>
  );
}
