# BugLaw website

Static site (HTML, CSS, a little JavaScript). No build step. Open `index.html` in a browser to see it.

## Plug in the animation
Edit `config.js`:
- **One video:** put the clip at `assets/scroll.mp4`, set `media.type: 'video'`. Scrolling scrubs it.
- **Smoothest (frames):** put the frames at `assets/frames/frame-0001.webp` ... and set
  `media.type: 'frames'` and `media.frames.count` to the number of frames.
- Optional pictures: `bookImage` (open book, blank pages) and `sealedImage` (closed book with the
  "CASE OPENED" seal). Without them the book and seal are drawn in CSS.

## Cut a video into frames (no install)
Open `tools/extract-frames.html` in Chrome, pick the video, press "Cut frames". It downloads
`frames.zip`; unzip into `assets/frames/` and set `type: 'frames'` and the count in `config.js`.

## Check it
- `index.html?only=case` shows just the form (quick look at the book).
- `tools/selftest.html` runs basic checks of the captions and the form (open in Chrome).

## Connect the form
In `config.js`, set `form.endpoint` (a form service URL that accepts JSON POST) or `form.email`
(opens the visitor's email app with the case filled in). With both empty the site runs in demo
mode and says so after submit.

## Get cases in Telegram
The form sends each case to a small Cloudflare Worker (`worker/telegram-relay.js`), which
forwards it to your Telegram. The bot token stays in the Worker, never in the site.
1. Telegram: open @BotFather. If a token was ever shared anywhere, send `/revoke` first. Otherwise
   `/newbot`. Copy the token. Send your bot any message ("hi").
2. Your chat id: open `https://api.telegram.org/bot<TOKEN>/getUpdates` in your browser and copy
   the number after `"chat":{"id":`.
3. Cloudflare (free account): dash.cloudflare.com -> Workers & Pages -> Create -> Worker, name it
   `buglaw-cases` -> Deploy -> Edit code -> replace everything with `worker/telegram-relay.js` -> Deploy.
4. Worker -> Settings -> Variables and Secrets: add `TG_BOT_TOKEN` (type Secret) and `TG_CHAT_ID`
   (Text). Once the site is live, add `ALLOWED_ORIGIN` (e.g. `https://flyingstraus.github.io`).
5. Put the Worker's address (`https://buglaw-cases.<you>.workers.dev`) in `config.js` as
   `form.endpoint`.
If the Worker fails, the page offers the visitor a Telegram chat with `form.telegram`, case typed in.
Only "How to reach you" is required. A hidden field catches simple bots.

## Blog
Add a file to `blog/posts/` (copy `_template.html`) and one line to `blog/posts.js`.

## Publish on GitHub Pages
1. Create a new public repository, e.g. `buglaw` (not the private brain repo).
2. Push this folder to it.
3. Repository Settings -> Pages -> Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. The site is live at `https://<username>.github.io/buglaw/` a minute later.
5. Later, with a domain: add it under Settings -> Pages -> Custom domain.
