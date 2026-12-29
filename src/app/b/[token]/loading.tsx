import { LoadingPanel } from "@/components/LoadingPanel";

export default function Loading() {
  return (
    <main className="section">
      <LoadingPanel label="Pulling the case file…" />
    </main>
  );
}
