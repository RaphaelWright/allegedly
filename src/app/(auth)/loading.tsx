import { LoadingPanel } from "@/components/LoadingPanel";

export default function Loading() {
  return (
    <main className="workstation auth-page">
      <LoadingPanel label="Opening your account…" />
    </main>
  );
}
