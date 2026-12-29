import Link from "next/link";
import { Wordmark } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import "../../g/guest.css";

export default function NotFound() {
  return (
    <main className="guest guest-gone">
      <Wordmark />
      <h1>This board is closed.</h1>
      <p>The link was turned off or replaced. Ask whoever sent it.</p>
      <Link className="button" href="/">
        What’s Allegedly?
        <Icon name="out" />
      </Link>
    </main>
  );
}
