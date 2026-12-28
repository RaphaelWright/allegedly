import { LoadingPanel } from "@/components/LoadingPanel";

export default function Loading() {
  return (
    <div className="file-content">
      <LoadingPanel label="Loading this folder…" />
    </div>
  );
}
