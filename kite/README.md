# Kite

A small private app for one family. Parents hold the string, children fly, and every moment shared away from the screen is tied to the kite's tail as a bow.

It keeps track of the parents' promises rather than the children's behaviour. There are no points, streaks, leaderboards, location or screen-time tracking, and it should not grow them.

| Parents | Older child | Little one |
| --- | --- | --- |
| ![Today](docs/img/parent-today.jpg) | ![My sky](docs/img/big-sky.jpg) | ![Home](docs/img/little-home.jpg) |

The family in the pictures is invented (`public/demo-data.js`).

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

Not yet tested: a real iPhone or iPad, a real deployment, and adding a photo through the screen.

## Put it on Cloudflare

Runs on the Workers Free plan. No paid product is used.

```
npx wrangler login
npm run deploy
npx wrangler secret put SETUP_CODE    # 12 or more characters; the app refuses setup without it
```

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
- Money is counted in plain numbers with no currency.

## Before you put anything personal here

If this repository is public, keep names, photos and addresses out of it. Real names are typed in the app and live only in the family's database.
