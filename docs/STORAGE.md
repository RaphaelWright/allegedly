# Storage

Private receipts belong in Cloudflare R2. Pending flow: authorise owner and quota, issue a short-lived upload URL, validate uploaded bytes and strip metadata before allowing reuse. Authorise each viewer before signing private reads. Public brand assets ship separately.

The implemented image flow reserves an owner-scoped database row, signs a 120-second PUT for incoming/{id}, validates and decodes the uploaded bytes, strips metadata, and writes a separate WebP object. Owner reads use 60-second URLs. Reservations cap the vault at 500 objects and 128 MiB, including recent pending uploads. Guests receive images as a stream after an access check, never as a signed URL. Confirm CORS, signed content length and lifecycle expiry on a real private bucket before enabling uploads for pilot users.

Cropping or covering writes a new object, points the row at it, then deletes the old one. Any URL already signed for the old object stops working.

Voice notes follow the same path. The upload must be 16 kHz mono 16-bit WAV lasting from half a second to two minutes. It is stored as receipts/{id}.mp3.

An upload that is refused is deleted from incoming/ at once. One that is never finished is deleted after an hour, on the person's next upload or in a daily round. Set the R2 rule that expires incoming/ after one day as well, because a file sent again just after filing is not tracked.

Thumbnails are kept in the API's memory, up to 32 MiB. The database is still asked every time, so a deleted or covered image is not served.

Deleting an account lists its files in Leftover in the same transaction, then deletes them in the background. Refused files are tried again every 10 minutes and when the API starts. Unfinished uploads stay listed for 5 minutes, because their upload address may still work.
