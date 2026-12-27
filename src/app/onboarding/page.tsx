import { redirect } from "next/navigation";
import { getProfile } from "@/lib/workspace";
import { Onboarding } from "@/components/workspace/Onboarding";
import "../desk/workspace.css";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page() {
  if ((await getProfile()).username) redirect("/desk");
  return <Onboarding />;
}
