# Kite

A small private app for one family. Parents hold the string, children fly, and every moment shared away from the screen is tied to the kite's tail as a bow.

It keeps track of the parents' promises rather than the children's behaviour. There are no points, streaks, leaderboards, location or screen-time tracking, and it should not grow them.

| Parents | Older child | Little one |
| --- | --- | --- |
| ![Today](docs/img/parent-today.jpg) | ![Her home](docs/img/big-sky.jpg) | ![Home](docs/img/little-home.jpg) |
| ![The weekly talk](docs/img/parent-together.jpg) | ![Home from school](docs/img/big-home.jpg) | ![Leaving soon](docs/img/little-go.jpg) |

The family in the pictures is invented (`public/demo-data.js`).

What it does besides the tail of bows:

- **Right now.** One tap from a parent starts "leaving in five", a pit stop or bedtime on the children's devices, so a voice does not have to say it five times. It can also be shown on the parent's own phone.
- **Set once.** Bedtime and the usual after-school plan run by the clock. Open promises come back one at a time, so nobody has to remember them.
- **A button for Siri and Shortcuts.** Settings makes an address that can start a moment and do nothing else. It answers only to POST, so a link preview cannot press it.
- **Home from school.** A parent says what there is to look forward to. The older child has her own few steps and says when she is ready.
- **My day.** Tomorrow's outfit, from drawn pieces or flat photos of her own clothes, seen only by her, and one short study session. Neither unlocks the other.
- **Interests are data.** Ideas follow what each child is into, and leave when it fades.
- **Grows with the little one.** A parent moves him along; the same games ask for more. Games live in `public/games.js`, one entry each.
- **The reward for doing something is a person.** A high five that a grown-up starts, then a short celebration. Nothing is collected or lost.

## Try it

```
npm install
npm run demo            # prototype with invented data, open /demo.html
cp .dev.vars.example .dev.vars   # then put your own code of 12+ characters in it
npm run dev             # the real app on your computer, open /#setup
```

## Test

```
npm test                # the family rules
npm run test:e2e        # the server: pairing, privacy, photos, retries
npm run test:browser    # three paired browsers, one of them offline (needs Playwright)
```

Not yet tested: a real iPhone or iPad, speech and sound on iOS, and adding a photo through the screen.

## Put it on Cloudflare

Runs on the Workers Free plan. No paid product is used.

```
npx wrangler login
npm run deploy
npx wrangler secret put SETUP_CODE    # 12 or more characters; the app refuses setup without it
npx wrangler secret put HOME_SETUP    # optional: "big=Maya;little=Leo;currency=EUR", so nobody has to type it
```

If the static-file upload is refused, as it can be behind a proxy, `npm run deploy:bundle` packs the same files into the Worker. Each file then counts as a request, which is still far below the free allowance for one family.

1. Open `https://<your-address>/#setup` on a parent's phone in Safari and type the setup code. This works once.
2. Share, Add to Home Screen, and open it from there. If it asks again, make a pairing code on the paired device. Safari and the Home Screen app may keep separate sign-ins.
3. For each other device: gear on the Today screen, choose the person, type the eight-character code on that device. Codes last ten minutes and work once.

**Do this first:** open it from the Home Screen on each child's iPad with their Screen Time settings on. There are [reports](https://developer.apple.com/forums/thread/728426) of Home Screen web apps going blank when web content is limited. If that happens, remove the `serviceWorker` line in `public/boot.js` and try again; you lose opening the app without a connection. If it still fails, the same screens need a thin native shell.

## How it works

```
devices  --static files, free-->  public/
devices  --/api/*-->  Worker (src/index.js)  -->  Family object (src/family.js)
devices  <--"changed" over a websocket--         events, photos, devices in its own SQLite
```

- **Everything is an event.** Events are appended in order; state is what you get by replaying them. `public/core.js` has one entry per event type: who may write it, when it is valid, who may read it.
- **The same rules run on both sides.** The device uses them to respond at once. The server uses them to decide.
- **Privacy is enforced by the server.** Events a person may not see are never sent to their device. The websocket carries only the word `changed`.
- **Offline is normal.** The device queues events with their own ids and sends them later. Sending one twice does nothing.
- **Taking something back removes the words**, not only the view of them. Heads-ups between parents lose their words after a day.
- **Devices, not accounts.** The cookie is HttpOnly and SameSite=Strict; only its hash is stored.
- **No build step** and no runtime dependencies.

### Why a Durable Object and not D1

Live updates between open devices, a timer for deletions, one database per family, and 30 days of point-in-time recovery on the free plan (D1 has 7). D1 would also work, with polling and a cron job.

### Known limits

- Whoever holds the Cloudflare login can read the database, including a question addressed to one parent.
- Removed words can still be recovered through Cloudflare's point-in-time recovery for up to 30 days.
- The notebook exists on one device only and has no backup.
- State is replayed from the full history each time the object wakes. At about 20 entries a day this is fine for years; add a stored snapshot before rows read approach 5 million a day.
- Money is counted, never held. The currency is only a label.
- A moment such as bedtime appears on a child's device only while Kite is open there. There are no push notifications yet.

## Before you put anything personal here

If this repository is public, keep names, photos and addresses out of it. Real names are typed in the app and live only in the family's database.
