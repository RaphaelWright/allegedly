import Image from "next/image";
import Link from "next/link";
import { Kiss, Wordmark } from "../Brand";

/** The torn-out magazine page shared by every account screen. */
export function AuthPage({
  label,
  title,
  note,
  google,
  children,
  footer,
}: {
  label: string;
  title: string;
  note: string;
  google?: boolean;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <main className="workstation auth-page">
      <Link href="/" aria-label="Allegedly home" className="auth-home">
        <Wordmark />
      </Link>
      <div className="auth-spread">
        <figure aria-hidden="true">
          <Image
            src="/assets/photography/whisper.webp"
            alt=""
            width={640}
            height={512}
            sizes="(max-width: 800px) 60vw, 420px"
            priority
          />
          <figcaption>between us, obviously</figcaption>
        </figure>
        <section className="paper-sheet">
          <Kiss />
          <small>{label}</small>
          <h1>{title}</h1>
          <p>{note}</p>
          {google && (
            <>
              {/* A full navigation: this route sets a cookie, then leaves the site. */}
              <a className="auth-google" href="/auth/google">
                Continue with Google
              </a>
              <p className="auth-or">or</p>
            </>
          )}
          {children}
          <footer>{footer}</footer>
        </section>
      </div>
    </main>
  );
}
