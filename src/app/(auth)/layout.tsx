import type { Metadata } from "next";
import "../desk/workspace.css";
import "./auth.css";
// Reset links carry a token, so no page here may leak its address.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
