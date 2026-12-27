import { Icon } from "@/components/Icon";
import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import "../guest.css";
export default function NotFound() {
  return (
    <main className="guest guest-gone">
      <Wordmark />
      <h1>This envelope is empty.</h1>
      <p>
        The link may have expired or been turned off. Ask whoever sent it for a
        new one.
      </p>
      <Link className="button" href="/">
        What’s Allegedly?
        <Icon name="out" />
      </Link>
    </main>
  );
}
