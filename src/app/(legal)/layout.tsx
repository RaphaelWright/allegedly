import Link from "next/link";
import { Kiss, Wordmark } from "@/components/Brand";
import { legal } from "./legal";
import "./legal.css";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fine-print">
      <header>
        <Link href="/" aria-label="Allegedly home">
          <Wordmark />
        </Link>
        <nav aria-label="The fine print">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </header>
      <main>
        <Kiss />
        {children}
      </main>
      <footer>
        <p>
          {legal.company} · Last updated {legal.updated}
        </p>
        <p>
          Questions? <a href={"mailto:" + legal.contact}>{legal.contact}</a>
        </p>
      </footer>
    </div>
  );
}
