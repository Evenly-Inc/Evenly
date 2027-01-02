# How Evenly is built

A map of the code: which part does what, what goes over the line, and what a phone keeps. For people and for Claudes.
How we work together is in [CLAUDE.md](../CLAUDE.md), what the app does is in [README.md](../README.md).

**Keep it true.** A pull request that moves a responsibility, adds a kind of record, a message, a saved field or a file changes this page too.
`test/map.test.js` checks that the lists are complete.

## The whole in one picture

```mermaid
flowchart TB
  subgraph phone [One phone]
    UI["<b>Screens</b><br/>ui-src → ui/index.html<br/>one page, no network"]
    SHELL["<b>Shell</b><br/>android/ and ios/<br/>window, notifications, sleep and wake"]
    API["<b>core/api.js</b><br/>the one door"]
    ROOM["<b>core/room.js</b><br/>everything a phone decides"]
    SYNC["<b>core/sync.js</b><br/>whom to keep, what to ask"]
    PURE["<b>Rules without memory</b><br/>records · trust · crypto · code"]
    DISK[("Files on the phone")]
  end
  OTHER["Other phones, and the keeper"]
  UI <-- "lines of JSON" --> SHELL <--> API --> ROOM
  ROOM <--> SYNC
  ROOM --> PURE
  SYNC --> PURE
  ROOM <--> DISK
  ROOM <-- "encrypted lines (Hyperswarm)" --> OTHER
```

There is no server. Every phone in an area holds signed records of people and locked letters for others, checks each one by the same rules, and passes it on. What you see on a screen is worked out on your own phone from those records.

The core is JavaScript and runs in Bare, a small engine inside both apps, away from the screen. The screens are one HTML page. Android and iPhone share all of it.

## Who is responsible for what

### Core

| File | Is responsible for | Is not |
| --- | --- | --- |
| `api.js` | The list of commands a screen may give, and the answers. Starting, erasing, moving and restoring | Any rule of the app |
| `records.js` | The kinds of record, their fields, sizes and lifetimes, and whether one is valid. The key it is stored under | Keeping them, or what they mean |
| `crypto.js` | Keys, signing, sealing, proof of work. Always an old and a new method together | Deciding when |
| `trust.js` | From invitations and friendships: how far away someone is, fair shares per branch, how warnings fade | Networking, storage |
| `code.js` | Writing and reading an invitation code | Whom it lets in |
| `sync.js` | Whom this phone keeps, what goes when it is full, and asking other phones only for what is missing | What a record means to you |
| `room.js` | **Everything else**, see below | |
| `backup.js` | Making and opening the locked backup text | What happens after it: that is in `room.js` |
| `chat-search.js` | Searching in chats | |
| `gif.js` | Checking a GIF from someone's phone, and leaving out what is not needed to show it | |
| `lock.js` | The lock on profiles (step 3a of [the plan](profile-access-design.md)): the keys of a circle and their numbers, which key locks, and locking and opening a profile, a sheet or a photo. **Not used by `room.js` yet** | Who gets a key, and when |
| `phone.js` | The first file in the engine on a phone: turns lines from the shell into calls to `api.js` | |

`room.js` has one class with everything in it. Its own headings are the closest thing to parts:

| Part of `room.js` | Does |
| --- | --- |
| (start of the file) | The files on disk: loading, saving, gathering small changes |
| identity | Making an account, starting again with a new invitation |
| network | Finding phones, lines in and out, `_message`, sleep and wake |
| the time | Noticing a wrong clock, and making again what got a wrong date. `_tick`, every half minute |
| shared storage | `put`: check a record, keep it, tell others, and react to it. `_drop` |
| circles | Who came in through whom, who can reach each other (`linked`: the same circle, or circles linked by friendships), distances, codes, knocks, introductions, comparing numbers |
| friends | Friendships, the card with your friends, letters between friends, and whether friends may get each other's card (told in the chat, `see` and `said` in `friends`), and dates who become friends (`stay` and `stayed` in `chats`: my choice and theirs; `date` in `friends`, and `stay` there until the numbers are compared: until then the friendship is not on the card, and their warnings do not count). Ending a chat with a date waits for a minute (`ends` in `chats`), so it can be undone |
| after a backup | Finding out what happened since the backup was made |
| bad experiences | Warnings, and passing them on to friends |
| sealed letters for me | Opening likes, passes, looks and letters of friends |
| what I publish | Profile, sheet, first messages, looks and likes |
| reacting to what arrives | What a new record means to me, the inbox |
| chats | Keys per message, sending, waiting, receiving, photos, skip and block |
| profile photos | Fetching, keeping and serving photos by their hash |
| computed by every phone | Who is on the cards, the numbers on a card, and `state()`: all the screens show |

### Screens and shells

| Where | Is responsible for |
| --- | --- |
| `ui-src/app.js`, `base.css`, `body.html` | All screens. `tools/build-ui.js` turns them into `ui/index.html`, which is in the repository |
| `android/…/Core.kt` | One engine per process, lines to and from it, freezing it, texts of notifications |
| `android/…/MainActivity.java` | The window with the page: share, paste, save, back, keyboard, camera, no screenshots of a photo that opens once |
| `android/…/CameraFile.java` | The one file where the camera app puts a photo for a chat. It goes as soon as the page has read it |
| `android/…/StayService.java` | "Stay connected": the service and the notifications |
| `ios/app/App.swift` | The same for iPhone. No notifications yet, and nothing runs while the app is closed |
| `ios/EvenlyCore/` | The engine for iPhone |
| `keeper.js` | A computer that stays on, holds more people and has no account. Nobody has to have one |

### Tests, models and tools

`test/` runs real peers, on a local network where it can. `sim/phone.js` measures the load on one phone, the `.c` files are models for a decision. `tools/preview.js` puts a few people in a browser. What runs when is in [local-checks.md](local-checks.md) and `.github/workflows/`.

## Between a screen and the core

A screen sends `{ id, cmd, args }` and gets `{ re: id, ok }` or `{ re: id, err }`. The commands are listed in `api.js`. From the core come:

- `state`: everything the screens show, whole, each time something changed;
- `note`: something for a notification, with a `kind`: `hello`, `answered`, `passed`, `expired`, `glance`, `message`, `photo`, `reacted` (an emoji, in `e`, on a message of mine), `ended`, `knock`, `noroom`, `in`, `friend`, `intro`, `reach`, `restoring`, `code` (a code I used does not work);
- `error`: something went wrong inside.

`init`, `sleep` and `wake` come from the shell, not from a screen. The core answers `asleep` once it has left the network.

**Whoever builds other screens needs only this door.**

## Between two phones

Each line is encrypted by Hyperswarm. A message is four bytes with the length and then JSON, 4 MB at most.

| `a` | Says |
| --- | --- |
| `hi` | My area and my time |
| `sum` | What I hold, in short |
| `ask` | Give me these |
| `r` | Records |
| `want`, `pic` | A profile photo by its hash, and here it is |
| `code` | What became of your request: the code was used, is too old, or a yes that has to wait. Signed by whoever made the code |
| `here` | I am the one you chat with, proven with a key only we two have |
| `mail`, `got` | A chat message directly, and it arrived |
| `photo`, `pgot` | A photo in a chat, with words if there are any, and it arrived. A phone says in `here` that it knows words with a photo, and GIFs |
| `seen`, `shot` | A photo that opens once was opened, and there was a screenshot |

Every message costs a little of a budget per line, and too much rubbish ends the line. Old and new versions ignore a message they do not know.

### The records

| Kind | Is | Who can read it | Lives |
| --- | --- | --- | --- |
| `p` | Profile | everyone | 14 days |
| `s` | Sheet: open chats, chats started, how first messages ended | everyone | 14 days |
| `f` | Card: keys, name and friends | everyone | a year |
| `v` | Invitation: who let whom in. If one number was used for two people, the earliest counts on every phone | everyone | 10 years |
| `q` | Somebody uses a code | everyone sees who asks, only the maker of the code knows it is theirs | 14 days |
| `h` | First message. For whom is visible, from whom is not | the receiver | 14 days |
| `g` | A like, a pass (or taking it back), or a letter to become friends | the receiver | 14 days |
| `l` | "Looked at you" | the receiver | 2 days |
| `m` | Chat message that could not go directly | the receiver | 14 days |
| `d` | It arrived, everyone may delete it | – | 14 days |

Rules for every kind: only the fields in `FIELDS`, not dated more than 10 minutes ahead, and old enough to forget means gone. Of `p`, `s` and `f` the newest one counts. A phone that is full keeps a random part of the letters, so together phones keep them all. What everyone can read is under discussion in #161 and #162.

## What a phone keeps

| File | Holds |
| --- | --- |
| `me.json` | `S`, everything about me. **The secret of the account is in here** |
| `chats/<id>` | The messages of one chat |
| `photos/<id>` | Photos in chats |
| `pics/` | Profile photos of others, 80 MB at most |
| `room.log` | The shared records, one per line. Can be lost without harm: others have them |
| `old.json` | Name and area of a very old account, to begin again |

What is in `S`:

| Group | Fields |
| --- | --- |
| Me | `v` (version, 2), `seed`, `city`, `profile`, `prefs`, `since`, `last` (when this was written), `here` (when someone last had the app open: two weeks later my profile is no longer renewed) |
| How I came in | `by`, `byName`, `claim`, `chain`, `late` (my number went to someone else first, so I need a new invitation) |
| People | `friends`, `invites`, `adds` (requests I made), `intros`, `grow` |
| Chats | `chats` |
| First messages | `sent`, `inbox`, `closes` (how they ended), `started`, `passed`, `no` |
| Likes and looks | `glances` (mine), `liked` (theirs), `looked` (mine), `looks` (theirs) |
| Put aside | `skipped`, `off` (whom my phone tells that I passed, and when), `gone` (who passed me, never on a screen), `hidden` (not today), `day`, `blocked`, `names` (of the blocked) |
| Warnings | `warn` (mine), `heard`, `told` |
| Letters between friends | `nk`, `nt` |
| After a backup | `restored`, `read`, `answered`, `answeredAt`, `mine`, `mineT`, `lost`, `lostNo`, `found` |
| Storage | `salt` (which letters I keep when full) |

A field that was added later is missing on older phones, so read it with a default.

## Follow one thing through the code

**A first message.** `hello` (what I publish) keeps it in `S.sent` → `_hello` locks it and does the work → `put` stores it and tells the others → on the other phone `put` checks it → `_react` sees it is for me → `_readInbox` opens it into `S.inbox` → `state()` → the screen. `answer` or `pass` puts the outcome on the sheet `s`, and that is how the sender hears.

**A first message after a backup.** Whoever put a backup back does not know the chats that began after it was made. Their first messages and likes say when they put it back (`back`), and `_forgot` on the other phone then starts such an older chat again, like `again` does for a chat that is in the backup. A letter from before the backup was put back may have been answered already on the lost phone, so `answer` writes a first message of its own.

**A chat message.** `say` → `_mailOut` makes a new key for each message. With a direct line it goes as `mail` and comes back as `got`. Without one it becomes a record `m` that others hold, and `d` clears it up. Both ways end in `_incoming`.

**A reply or a reaction.** Both travel inside a chat message: `{ m, re }` for a reply, `{ k: 'react', re, e, m }` for a reaction (an empty `e` takes it back). `re` says which message is meant: who wrote it, how it starts and when, or the name of the photo. The receiver looks it up in its own copy and shows the words from there. So nobody can put words in a quote that were never written, and it also works for messages from before this existed. A version that does not know them shows `m`: the reply as a normal message, the reaction as a line of text.

**Who is on the cards.** Invitations `v` and cards `f` → `trust.js` works out distances and shares → `sync.js` decides whom to keep → `people()` picks who fits and is near enough → `state()`.

## Rules that keep it sound

1. **Whatever comes from another phone is unknown until it was checked**, also after it was unlocked: a letter only says who sent it, not that what is in it makes sense. One such letter once kept phones off the network (#223).
2. **What must not be lost is saved before anything else happens**: `save(true)`.
3. **A screen knows nothing about the network, and the core nothing about a screen.** They meet in `api.js` only.
4. **`records.js`, `trust.js`, `crypto.js` and `code.js` have no memory.** Same question, same answer. Keep it so.
5. **Slow work goes in small pieces**, because the phone in someone's hand has to stay smooth.
