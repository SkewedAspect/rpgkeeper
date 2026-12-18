<h1>
    <img width="32" height="32" src="src/client/assets/images/logo.png">
    RPGKeeper
</h1>

* Production: https://rpgkeeper.com
* Beta: https://beta.rpgkeeper.com

RPGKeeper is a digital character manager. While there are many others out there that are targeted to one or two systems, RPGKeeper aims to be a _universal_ character management system. It can support any TTRPG system ever created, as long as that system is added into it's codebase. Building a system is a time-consuming process, but it's possible to get the basics going in just a few hours. With support for a 'generic' system, RPGKeeper allows you to get down to playing quickly even if it doesn't support your game with a dedicated system.

## FAQ

### But what about Roll20?

Don't get us wrong, Roll20 certainly has a lot of features, and a dedicated fanbase. But Role20 is a map first, and a character/campaign manager second. Often, character sheets are built based off the official paper sheets from games; which often don't translate well to a digital format. RPGKeeper takes a different approach: we focus on building user experiences centered around playing your character, without worrying about keeping the sheet the same as the paper version. Characters are a first class citizen.

### How many Characters can I have?

Currently, there are no limits on number of characters.

### I have a game I want to add a system for!

Well, are you a developer? RPGKeeper is written in [VueJS][vue], [TypeScript][ts], and [NodeJS][node]. If you know (or are willing to learn) those technologies, then fork the code, and start adding a system. If, instead, you're just a gamer and want us to do the work, then [Request a System](https://github.com/Morgul/rpgkeeper/issues/new?labels=system%20request&title=[Request]%20).

### Can I share a link to my character?

You can! Simply copy the url from your browser, and send that link to someone else. They will see a read-only version of your character.

---

## Docker

RPGKeeper is available as a Docker image at `morgul/rpgkeeper:latest`.

### Quick Start

```bash
docker run -d -p 5678:5678 morgul/rpgkeeper:latest
```

**Note:** Without a volume mount, any characters or data you create will be lost when the container stops. See Volume Mounts below for persistent data.

### Environment Variables

**Authentication:**
- `DOMAIN` - The public address RPGKeeper is reached at, with its protocol (e.g., `"https://rpgkeeper.example.com"`). Sign-in links, the Google callback and the session cookie are all built from it. Required unless you run in Single User Mode.
- `SESSION_SECRET` - A long random string used to sign session cookies. If it is not set, a random one is generated at startup and every restart signs everyone out.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` - Google OAuth credentials. The authorized redirect URI in the Google console is `<DOMAIN>/auth/google/redirect`. The old names, `CLIENT_ID` and `CLIENT_SECRET`, still work but are deprecated.
- `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` - Discord OAuth credentials. The redirect in the Discord developer portal is `<DOMAIN>/auth/callback/discord`.

Each sign-in provider is switched on by setting both of its values, and the sign-in page lists whichever are on. A provider account whose email address is unverified cannot be used to sign in.

**Email and password accounts:**
- `LOCAL_ACCOUNTS` - `true` (default) or `false`. Lets people sign up with an email address and a password.
- `SMTP_HOST` - The mail server used to verify email addresses and reset passwords.
- `SMTP_PORT` - Its port (default `587`). Port `465` uses TLS from the start.
- `SMTP_USER` / `SMTP_PASSWORD` - The login for that server. Set both, or neither. A login is only ever sent over an encrypted connection.
- `MAIL_FROM` - The address mail comes from (e.g., `"RPGKeeper <noreply@example.com>"`). Defaults to `SMTP_USER`.

To send from Gmail, use `smtp.gmail.com`, your address, and an [app password](https://support.google.com/accounts/answer/185833).

With a mail server, a new account can't be used until its email address is verified. Without one:
- New accounts work straight away, and nobody checks that the address is theirs. **Set up mail, or turn local accounts off, if your server is open to people you don't know.**
- Verification and password reset links are written to the server log. If someone forgets their password, have them ask for a reset, then send them the link from the log.

**Admin/Mod Assignment:**
- `ADMIN_EMAILS` - Comma-separated list of email addresses that should automatically get admin privileges when they create an account with a verified address (e.g., `"user@example.com,admin@example.com"`)
- `MOD_EMAILS` - Comma-separated list of email addresses that should automatically get moderator privileges in the same way

Without a mail server, sign up with your admin address and then open the verification link from the server log.

**HTTP / HTTPS:**
- `USE_SECURE_HEADERS` - `true` (default) or `false`. Sends the headers that force browsers onto HTTPS. Set to `false` if you serve RPGKeeper over plain HTTP, otherwise the page will not load.
- `USE_SECURE_COOKIE` - `auto` (default), `true` or `false`. Controls the `Secure` flag on the session cookie. `auto` sets it when `DOMAIN` is an `https://` address. `true` always sets it, and the browser then only sends the cookie over HTTPS.
- `TRUST_PROXY` - The number of reverse proxies in front of RPGKeeper (default `0`). The proxies must forward `X-Forwarded-Proto` and `X-Forwarded-For`. Leave at `0` if there is no proxy.

Example:
```bash
docker run -d -p 5678:5678 \
  -e DOMAIN="https://beta.rpgkeeper.com" \
  -e ADMIN_EMAILS="your.email@example.com" \
  -v /path/to/rpgk.db:/app/db/rpgk.db \
  morgul/rpgkeeper:latest
```

Example, serving over plain HTTP on a trusted network:
```bash
docker run -d -p 5678:5678 \
  -e USE_SECURE_HEADERS="false" \
  -v /path/to/rpgk.db:/app/db/rpgk.db \
  morgul/rpgkeeper:latest
```

### Single User Mode (No Authentication)

For personal, single-user deployments where the container is NOT exposed to the internet, you can enable Single User Mode to bypass authentication entirely.

**⚠️ WARNING:** Single User Mode has NO authentication security. Anyone who can access the container can view and modify all data. Only use this for personal deployments on trusted networks.

Enable Single User Mode:
```bash
docker run -d -p 5678:5678 \
  -e SINGLE_USER_MODE="true" \
  -v /path/to/rpgk.db:/app/db/rpgk.db \
  morgul/rpgkeeper:latest
```

When enabled:
- Sign-in is disabled
- A default user account is automatically created
- All requests are automatically authenticated as this user
- No login screen is shown
- Logout functionality is disabled

**Recommended use cases:**
- Personal home server deployments (not internet-facing)
- Local development/testing
- Single-user containers on trusted networks

**Not recommended for:**
- Multi-user deployments
- Internet-facing servers
- Shared hosting environments

### Volume Mounts

The image includes a pre-built `static.db` file at `/app/db/static.db` containing official game supplement definitions (weapons, armor, talents, etc.).

**Important:** If you mount a volume at `/app/db`, it will shadow the bundled `static.db` file. You have two options:

**Option 1: Mount only the database file (recommended)**
```bash
docker run -d -p 5678:5678 -v /path/to/rpgk.db:/app/db/rpgk.db morgul/rpgkeeper:latest
```

**Option 2: Mount the directory and copy static.db (one-time setup)**
```bash
# Start container
docker run -d --name rpgkeeper -p 5678:5678 -v /path/to/data:/app/db morgul/rpgkeeper:latest

# Copy static.db to your volume
docker cp rpgkeeper:/app/db/static.db /path/to/data/static.db

# Restart container
docker restart rpgkeeper
```

---

## Development

RPGKeeper is, and always will be an open source project. We want to encourage developers to help improve it, and add new features that we haven't even considered before. As such, we want to keep how to contribute front and center in this readme. All contributions are welcome!

### Getting started

Before getting started you will need the following installed:

* NodeJS >= v16

You will also need to add a .env file to the root of the project. This file should contain the following:

```dotenv
# Defaults for local development
SESSION_SECRET='etched municipality unconscionably fribble *&^%$## 88'
GOOGLE_CLIENT_ID='<your Google client ID>'
GOOGLE_CLIENT_SECRET='<your Google client secret>'
SERVER_PORT=5678

# Send mail to Mailpit. Start it with `npm run mailpit`, and read the mail at http://localhost:8025.
# SMTP_HOST='localhost'
# SMTP_PORT=1025
# MAIL_FROM='RPGKeeper <noreply@rpgkeeper.test>'
```

You will want to replace these with your own values (especially `SESSION_SECRET`). You can get a
`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` by creating a new project in the 
[Google Developer Console](https://console.developers.google.com/).

### Running

The first thing you will want to do is to install dependencies:  

* `npm`

Finally, you will need to start the dev server:

* `npm run dev`

It should create a new database file: `<project_root>/db/rpgk.db`. You should now be able to access the running client
at http://localhost:5678/.

#### Testing email

To see the emails RPGKeeper sends, uncomment the mail settings in your `.env` file and start [Mailpit](https://mailpit.axllent.org),
a local mail server that catches everything and delivers nothing. It needs Docker:

* `npm run mailpit`

Restart the dev server after changing `.env`. The mail shows up at http://localhost:8025, and is gone once Mailpit stops.
With the settings on, new accounts have to verify their email address. With them commented out, accounts work straight
away, and links are written to the server log.

#### Checking your work

Before you are allowed to push, the project will force you to run through the linter. If the linter doesn't pass, you don't get to push. To check on your own, I recommend you run: `npm run lint`. If this passes then you know you're good to go.

_Note: Merge requests will not be accepted without passing linting._

[vue]: https://vuejs.org/
[ts]: https://www.typescriptlang.org/
[node]: https://nodejs.org/en/
