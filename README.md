# bezyevski.com

The family-roots site. It runs on a spare phone at home, behind a Cloudflare
tunnel. This repository is what the phone copies from.

## What is here

- `public/` — the site itself: the pages, the styles, the scripts, the photos,
  the documents and the fonts. This is what visitors see.
- `server.js`, `stats.js`, `zipper.js`, `mailer.js`, `backup.js` — the server.
- `setpw.js`, `setmail.js` — one-time setup helpers, run by hand on the phone.
- `pull.sh` — runs on the phone and keeps it in step with this repository.
- `install.sh` — one-time install of that updater.
- `MANIFEST` — every file a download must contain before it may be installed.
- `VERSION` — changing this is what tells the phone there is something new.

## What is deliberately not here

The messages people send through the site, the files they attach, the admin
password and the mail settings. Those live only on the phone, in `data/` and
`uploads/`, and no update ever touches them.

That is also why this repository can be public: nothing in it is secret. The
site's security does not rest on the code being unread.

## How an update reaches the phone

1. Change files here and commit them.
2. Put a new value in `VERSION` and commit that too.
3. Push.

Within about three minutes the phone notices the new `VERSION`, downloads the
repository, and checks that every path in `MANIFEST` is present and not empty.
If anything is missing it installs nothing — this is what stops a partial
download from quietly deleting files, which is how the fonts and the admin page
were once lost.

If the download is complete it is installed, the server restarts, and the phone
checks that `/healthz`, `/`, `/admin` and `/sitemap.txt` all answer. If any of
them does not, the previous version goes straight back up.

`pull.sh` updates itself the same way, last, only once the new version has been
proved good.

## Backups

Once a week the phone mails itself a ZIP of every message and every attached
file to the owner's address, using the same mail settings the contact form
already uses. If the archive is too large for mail it sends the messages alone
and says so.

## Adding a file

Add it under `public/` (or at the root, if it is server code), add its path to
`MANIFEST`, bump `VERSION`, and push. A file that is not in `MANIFEST` is not
protected: a download missing it will still be installed.
