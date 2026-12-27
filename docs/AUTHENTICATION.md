# Authentication

Allegedly has its own account pages: /sign-in, /sign-up, /verify, /forgot-password and /reset-password. Their server actions call WorkOS, which stores credentials, creates codes and reset tokens, and issues sessions. Passwords are never stored or logged here. Google sign-in goes from /auth/google straight to Google and returns to /callback. Nest independently verifies the access token before loading the current profile. Users deleted from the WorkOS dashboard are not removed here yet.

The API pins the per-client WorkOS JWKS endpoint and requires RS256, the configured issuer, expiration, a user subject, session ID and matching client ID. The web never passes an owner ID from a form. See the [WorkOS session token reference](https://workos.com/docs/reference/authkit/session-tokens).

An unverified sign-in is held for ten minutes in an httpOnly cookie. Password reset requests give the same answer whether or not an account exists. Sign-up does say when an email is already registered. Signing up again with the right password continues instead, so an unfinished account can still get its code. Sign-out clears the cookie and revokes the WorkOS session from the server. MFA, SSO and Radar challenges show an unsupported message.

Dashboard setup: add the callback under Redirects and turn off the default WorkOS emails for email verification and password reset, or people receive two of each. WorkOS staging reserves example.com for its sample SSO organisation, so do not use it for test accounts.

## Account emails

src/lib/email.ts renders and sends the verification code, password reset and password changed emails through the Resend API. It needs RESEND_API_KEY and EMAIL_FROM on the web service. Codes and links stay out of subjects, previews and logs. Idempotency keys limit a verification email to one a minute. Reset requests are limited to one a minute per address on each server instance. The header is public/assets/email/header.jpg, attached inline.

## Deleting an account

The closeAccount action asks Nest to delete the account first, then deletes the WorkOS user and clears the cookie. If WorkOS refuses three times, /goodbye asks the person to sign in once more. Nest then answers 410, which sends any signed-in page to /auth/leave to finish. That address does nothing while the account still exists.
