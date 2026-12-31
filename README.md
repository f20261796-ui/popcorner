# PopCorner

A private screening room for up to six people, in the browser. Share a tab or play the same video file in sync, stay on camera, and keep a shared list of what to watch next.

**Live:** https://popcorner-beta.vercel.app

No sign-up. Create a room, share the link, and people join.

## What it does

- **Rooms of up to six.** Video, voice and chat go straight between browsers.
- **Watch together.** Share a Chrome tab, or everyone opens the same video file and it stays in sync. Anyone can play, pause or jump.
- **Shared lists.** A film picker and a watch log with ratings, saved on every device.
- **Extras.** Reactions, a soundboard, a break timer and group snapshots.
- **Keyboard.** `M` mute, `V` camera, `F` fullscreen, `C` chat, `I` connection stats. The full list is in Settings.

## Two-person room

https://popcorner-beta.vercel.app/us/ is the earlier version for two people. It has the couple extras that the group room doesn't: kiss cam, blanket, holding hands, love notes and moods. It is one self-contained file, `us/index.html`. Its rooms are separate from the group rooms, but on the same device the two versions share your name, lists, settings and photos.

## How it works

```mermaid
flowchart LR
  A[Browser A] <--> B[Browser B]
  B <--> C[Browser C]
  A <--> C
  P[PeerJS server] -. introduces .-> A
  P -. introduces .-> B
  P -. introduces .-> C
```

A room has six seats. You take the first free one, then call everyone already sitting. If the first person leaves, the room carries on.

| Problem | What the code does | Where |
| --- | --- | --- |
| Two people call each other at once | Both keep the link with the smaller ID | `src/link.js` |
| Two people arrive in the same second and miss each other | Everyone asks again on a schedule | `src/link.js` |
| The film drifts | Nudges speed by up to 6%. It only jumps when more than 2 seconds out | `src/logic.js` |
| People edit a list while apart | Merges by ID and remembers removals, so deleted films stay deleted | `src/logic.js` |
| A full room uses a lot of upload | Cameras and shared tabs step down in quality as people join | `src/stage.js` |

It's plain HTML, CSS and JavaScript with no build step. Lists and settings live in `localStorage`, snapshots in IndexedDB. There is no database.

```
index.html          the page
styles.css
src/logic.js        list merging and playback sync, with no page or network code
src/link.js         seats, links, messages
src/stage.js        tab sharing and quality
src/playback.js     same-file sync
src/cams.js  media.js  controls.js  lobby.js  state.js
src/lists.js  extras.js  snapshots.js  stats.js  sync-extras.js
vendor/             PeerJS
tests/              logic tests and a four-person browser test
us/index.html       the two-person version, in one file
```

## Run it

```bash
python3 -m http.server 8000
```

Open http://localhost:8000 in two or more windows. Cameras need `localhost` or HTTPS.

## Test it

Open `/tests/index.html` for the logic tests. For four people in real Chrome (macOS):

```bash
python3 tests/group.py
```

It covers joining, group chat, camera layout, four people editing a list at once, tab sharing, the first person leaving, rejoining, a full room and a phone-sized screen.

## Known limits

- Every guest adds one more video upload for everyone, so six is the cap. Beyond that it would need a media server.
- Joining and starting a share depend on PeerJS's free public server, which can take several seconds.
- Strict college or office Wi-Fi can block direct links. You can add a TURN relay in Settings.
- Tab sharing needs a desktop browser.
- Tested with four people on one computer, not yet with six on separate networks.

## Credits

Built by Ishan Fulbandhe with Claude, an AI coding assistant. Uses PeerJS (MIT) and Lucide icons (ISC).
