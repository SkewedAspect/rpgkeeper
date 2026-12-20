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

### How do I sign in?

With a Google account, a Discord account, or an email address and a password. The sign-in page lists whichever of those the server you're on has switched on. Once you're signed in, your account page lets you link the others to the same account. If you run your own server, see [Signing In](#signing-in).

---

## Docker

RPGKeeper is available as a Docker image at `morgul/rpgkeeper:latest`.

### Quick Start

```bash
docker run -d -p 5678:5678 morgul/rpgkeeper:latest
```

**Note:** Without a volume mount, any characters or data you create will be lost when the container stops. See Volume Mounts below for persistent data.

For a server you and your friends can actually use, see [Running a Server at Home](#running-a-server-at-home).

### Running a Server at Home

This is the setup for a server on your home network that you and your friends reach from your own devices. It uses email and password accounts, plain HTTP, and no mail server. **Don't open it to the internet like this.** Anyone who can reach it can make an account.

**1. Find the address your friends will use.** That's the IP address or name of the machine RPGKeeper runs on, plus the port: for example `http://192.168.1.50:5678`. Give the machine a fixed address in your router, or the address will change and sign-in will stop working.

**2. Save this as `compose.yml`**, with your own address, secret and email address in it:

```yaml
services:
  rpgkeeper:
    image: morgul/rpgkeeper:latest
    restart: unless-stopped
    ports:
      - "5678:5678"
    environment:
      # The address from step 1, exactly as it's typed into a browser.
      DOMAIN: "http://192.168.1.50:5678"
      # Needed for plain HTTP. Without it the page won't load.
      USE_SECURE_HEADERS: "false"
      # Any long random string. `openssl rand -hex 32` makes one.
      SESSION_SECRET: "change-me"
      # The address you'll sign up with, so your account is an admin.
      ADMIN_EMAILS: "you@example.com"
    volumes:
      - rpgkeeper-db:/app/db

volumes:
  rpgkeeper-db:
    name: rpgkeeper-db
```

**3. Start it:**

```bash
docker compose up -d
```

**4. Make your account.** Open the address from step 1, choose "Create an account", and sign up with the address you put in `ADMIN_EMAILS`. The account works straight away, but it only becomes an admin once its address is verified. With no mail server, the verification link is written to the log instead of being sent:

```bash
docker compose logs rpgkeeper | grep verify-email
```

Open the link from that line, then sign in.

**5. Invite your friends.** Send them the address from step 1. They make their own accounts the same way, and don't need to verify anything.

Things to know:

- **`DOMAIN` has to match what people type.** Sign-in is refused from any other address, so if you use `http://192.168.1.50:5678`, then `http://localhost:5678` won't work, even on the server itself.
- **Forgotten passwords:** have your friend use "Forgot your password?" on the sign-in page, then find the link with `docker compose logs rpgkeeper | grep reset-password` and send it to them. Links work for one hour.
- **Backups:** everything is in the `rpgkeeper-db` volume. Back up `rpgk.db` from it.
- **Updating:** run `docker compose pull`, then `docker compose up -d`. The official game data (`static.db`) lives in the same volume, so it stays at the version you first started with. To bring it up to date as well, copy the new one in and restart:

  ```bash
  docker run --rm -v rpgkeeper-db:/dest morgul/rpgkeeper:latest cp /app/db/static.db /dest/
  docker compose restart
  ```
- **Google sign-in won't work here.** Google only sends people back to `https://` addresses on a real domain name.
- **The image is built for 64-bit Intel and AMD machines only.** It won't run as is on a Raspberry Pi or other ARM machine.

If it's only ever you, [Single User Mode](#single-user-mode-no-authentication) skips sign-in altogether. To put a server on the internet, set up a mail server and HTTPS first: see [Signing In](#signing-in).

### Environment Variables

**Authentication:**
- `DOMAIN` - The address people type into their browser to reach RPGKeeper, with its protocol and, if it isn't the default, its port. It doesn't have to be a domain name: `"https://rpgkeeper.example.com"` and `"http://192.168.1.50:5678"` both work. Sign-in is only accepted from this address, and sign-in links, the Google and Discord callbacks and the session cookie are all built from it. Without it, RPGKeeper assumes `http://localhost:5678`, so set it unless that's the only address you use or you run in Single User Mode.
- `SESSION_SECRET` - A long random string used to sign session cookies. If it is not set, a random one is generated at startup and every restart signs everyone out.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` - Google OAuth credentials. The authorized redirect URI in the Google console is `<DOMAIN>/auth/google/redirect`. The old names, `CLIENT_ID` and `CLIENT_SECRET`, still work but are deprecated.
- `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` - Discord OAuth credentials. The redirect in the Discord developer portal is `<DOMAIN>/auth/callback/discord`.

Each sign-in provider is switched on by setting both of its values. See [Signing In](#signing-in) for how the sign-in options work.

**Email and password accounts:**
- `LOCAL_ACCOUNTS` - `true` (default) or `false`. Lets people sign up with an email address and a password.
- `SMTP_HOST` - The mail server used to verify email addresses and reset passwords.
- `SMTP_PORT` - Its port (default `587`). Port `465` uses TLS from the start.
- `SMTP_USER` / `SMTP_PASSWORD` - The login for that server. Set both, or neither. A login is only ever sent over an encrypted connection.
- `MAIL_FROM` - The address mail comes from (e.g., `"RPGKeeper <noreply@example.com>"`). Defaults to `SMTP_USER`.

To send from Gmail, use `smtp.gmail.com`, your address, and an [app password](https://support.google.com/accounts/answer/185833).

Local accounts behave differently with and without a mail server. See [Email and password](#email-and-password).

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
  -v rpgkeeper-db:/app/db \
  morgul/rpgkeeper:latest
```

Example, serving over plain HTTP on a trusted network:
```bash
docker run -d -p 5678:5678 \
  -e USE_SECURE_HEADERS="false" \
  -v rpgkeeper-db:/app/db \
  morgul/rpgkeeper:latest
```

### Signing In

RPGKeeper has three ways to sign in, and a server can offer any mix of them. The sign-in page at `/login` lists the ones that are switched on.

| Sign-in option | Switched on by |
|---|---|
| Google | Setting `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` |
| Discord | Setting `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` |
| Email and password | On by default. Set `LOCAL_ACCOUNTS="false"` to switch it off |

All of them need `DOMAIN` set to the address people reach the server at, which can be a home network address. The settings themselves are described under [Environment Variables](#environment-variables), and [Running a Server at Home](#running-a-server-at-home) has a complete example.

#### Google and Discord

Signing in with a provider for the first time creates the account. A provider account whose email address is unverified can't be used to sign in.

#### Email and password

People sign up at `/sign-up` with a display name, an email address and a password of at least 8 characters. A forgotten password is reset from the "Forgot your password?" link on the sign-in page. Verification and reset links work for one hour.

Password attempts are limited to 10 every 15 minutes.

What happens next depends on whether the server can send mail (`SMTP_HOST` is set):

- **With a mail server:** a new account can't be used until its owner opens the verification link they're emailed. Reset links are emailed too.
- **Without a mail server:** new accounts work straight away, and nobody checks that the address is theirs. **Set up mail, or switch local accounts off, if your server is open to people you don't know.** Verification and reset links are written to the server log instead. If someone forgets their password, have them ask for a reset, then send them the link from the log.

#### Using more than one

Each account can have several ways to sign in. The account page at `/account` lists them, and lets a signed-in user:

- Link a Google or Discord account, even one with a different email address.
- Set, change or remove a password.
- Unlink any of them, as long as one way to sign in is left.

Signing in with Google or Discord for the first time joins an existing account by itself when the email addresses match and both are verified. An account whose address was never verified is left alone: the sign-in is refused, and the page says to sign in the way you did before, or to reset the account's password. A reset proves the address, because the link only goes there.

### Single User Mode (No Authentication)

For personal, single-user deployments where the container is NOT exposed to the internet, you can enable Single User Mode to bypass authentication entirely.

**⚠️ WARNING:** Single User Mode has NO authentication security. Anyone who can access the container can view and modify all data. Only use this for personal deployments on trusted networks.

Enable Single User Mode:
```bash
docker run -d -p 5678:5678 \
  -e SINGLE_USER_MODE="true" \
  -v rpgkeeper-db:/app/db \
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

Everything RPGKeeper stores is in `/app/db`. Mount that whole folder. Don't mount `rpgk.db` by itself: the database keeps recent changes in files next to it (`rpgk.db-wal` and `rpgk.db-shm`), and they have to be kept with it.

The folder also holds `static.db`, the official game data (weapons, armor, talents, etc.) that comes with the image. Mounting over `/app/db` hides the image's copy, so the mounted folder needs one of its own.

**A named volume (simplest).** Docker fills a new named volume with the image's files, `static.db` included:

```bash
docker run -d -p 5678:5678 -v rpgkeeper-db:/app/db morgul/rpgkeeper:latest
```

**A folder on the host.** Copy `static.db` into the folder first, then start the container:

```bash
docker run --rm -v /path/to/data:/dest morgul/rpgkeeper:latest cp /app/db/static.db /dest/
docker run -d -p 5678:5678 -v /path/to/data:/app/db morgul/rpgkeeper:latest
```

Without `static.db` the server still runs, but the official game data is missing.

**After updating the image,** run the same copy again to get the new game data, then restart the container. Use the volume's name in place of the folder for a named volume:

```bash
docker run --rm -v rpgkeeper-db:/dest morgul/rpgkeeper:latest cp /app/db/static.db /dest/
```

**Moving from a single mounted file:** the files that go with your `rpgk.db` are inside the old container, so copy the whole folder out of it before you remove it. Then start a new container with that folder mounted:

```bash
docker stop rpgkeeper
docker cp rpgkeeper:/app/db/. /path/to/data/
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
