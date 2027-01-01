# bezyevski.com

The public pages of the site that runs on the Galaxy S8+ at home.

The phone checks `VERSION` here every three minutes. When it changes, the phone
downloads this repository, replaces `public/`, and restarts.
If the new version does not answer, the phone puts the previous one back by itself.

Only `public/` is here - the pages the site already shows anyone. The server code,
the password, the mail settings and the messages people send stay on the phone only.
