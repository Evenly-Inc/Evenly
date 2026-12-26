# RFC: only people within reach can read a profile

Status: proposal for the owner, Jeroen and Kevin. It changes nothing in `core/`. Issue: #161. Tested on `c7eb8f4`.

**In short.** Today any device can collect the profiles of an area, without an invitation. The proposal is to lock profiles, and to let the key travel from friend to friend, as far as the person chose. Whether someone dates has a lock of its own, and friends in between never get that key. Any phone may still carry the locked profile, so it keeps arriving when friends are offline.

This stops strangers. It does not stop somebody within reach who copies what they may read.

## Decisions

| | Question | Answer |
| --- | --- | --- |
| 1 | May any phone carry a **locked** profile, or only friends? | **Open.** Advice: any phone, because it cannot open it |
| 2 | How far can a new profile be read? It is 6 handshakes now | **4**, and everyone can change it (owner, 26 December 2026) |
| 3 | May the friends in between find out that someone dates? | **No.** This is part of the core, not something for later (owner, 26 December 2026) |
| 4 | Start clean, with everyone on the new version at once? | **Yes** (owner, 26 December 2026) |

## What is wrong now

`_message` answers any device that says hello, and `give` (`core/sync.js`) hands over what it asks for. #161 has a script: a device without an account got every name, age, photo, job, friend list, inviter, chat count, and whether and whom people want to date.

## The proposal

**1. Lock the profile.** Everyone has a random profile key. These parts are locked with it, using the `lock` we already have:

| Record | Stays readable for all | Locked |
| --- | --- | --- |
| `p` profile | who it belongs to (a number), date, hashes of the locked photos | everything else, and the name from the card |
| `f` card | keys, who invited them, friends as numbers without names | nothing, but the name is gone from it |
| `s` numbers | who it belongs to, date | everything, also what happened to first messages (`cl`) |
| photos | the locked file, named by its hash | the picture. Its key is in the profile |
| `v` invitation, `x` proof of cheating | all of it: every phone has to check these | nothing |

**The list of friends stays open in the first version**, as numbers. Distance, the fair share per branch, the backup and "knows 2 of your friends" all read it. Closing it is a second step with its own measurements. Until then a stranger can see a net of numbers, without names, photos or choices.

**`cl` can only be locked together with #157.** Now every phone uses it, with `h`, to count who is waiting. When `h` is private, a stranger cannot count any more. Then the person's own phone reports how many are waiting, as it does for open chats. A modified app can lie about that, as it can now about open chats.

The signature covers the locked record, so any phone can still check who made it. The record also names a hash of the key, inside the signature, so a wrong key is recognised. Sizes are rounded up. After opening, a phone checks the rules it now checks before storing, such as 18 and over.

`m`, `h`, `g`, `l`, `d` and `q` are messages, first messages, likes, looks, receipts and code requests. Who may carry those is for #157. This proposal does not change that, but it adds one kind: the question about dating in step 3.

**2. Hand the key on.** A friend gets it in the friend letter, which already carries `nk` and goes out again when that changes (#163). From there it goes on in the chats between friends: "this person, this key, this many handshakes left". It is locked with the key of that chat, because the line between two phones only uses the older kind of encryption. When the friend is offline, it waits like any other message, with the carriers that #157 allows. Each phone takes one off and stops at zero. Whoever chose their whole circle has no end.

Whoever lets someone in hands over the keys they have at once, so a newcomer sees people right away.

A code request carries the name and photo, locked for the one who made the code. Otherwise nobody can see who is knocking.

**3. Dating has a lock of its own, from the first version.** Whether you date, whom you look for and what you hope for are not in the profile, and they never travel through friends.

- Someone who dates asks the phones of people within reach, nearest first, a small group a day. The question is a sealed letter with their own dating part and profile key in it.
- Your phone answers with yours only if you date too, what you both look for fits, and they are not your friend or blocked. Otherwise it does not answer, and the normal app throws the question away without showing it. No answer can also mean that the phone was off.
- Cards then show only people who answered. Both sides have what they need, so a like or first message does not have to carry a profile key.

*What it costs:* somebody has to ask first, and that shows that they date to the phone they ask. The normal app does not tell its owner. A modified app could, and could also say that its owner dates to get answers, but only one person at a time and under its own name. Friends never get an answer, but could learn it from someone else.

*What it needs:* a way to reach someone who is not a friend. That is the same open question as for likes and first messages in #157, so it should get one answer. **If this is not ready, dating stays off in that version. It does not fall back to something weaker.**

**4. When a friendship ends or you block someone:** a new profile key, in the same letters that #163 already sends with the new `nk`. Others keep seeing the last version until the new key reaches them. A phone also makes a new key now and then, so that people who drifted out of reach do not keep it.

## Numbers

From `sim/readers.c`: 200,000 people with 8 friends each. A model, not a measurement on phones.

| Handshakes | People who can read | Chance that one of them copies everything, if 1 in 1,000 does | An ex-friend is still within reach through others |
| --- | --- | --- | --- |
| 2 | 74 | 7% | 12% |
| 3 | 543 | 40% | 43% |
| 4 | 3,840 | 94% | 68% |
| 6 | 98,003 | 100% | 93% |

With 4 friends each, 4 handshakes are 295 people. With 15 friends each, they are 33,070. So the same choice means something else for everyone, and the screen should show the number of people, not only handshakes. In real life friends know each other more often than in this model, so the last column is probably too low.

How long until someone can read a **new** profile (or one with a new key):

| Handshakes | Only when both are online: 1 / 3 / 7 days | Friends also carry it as a letter: 1 / 3 / 7 days |
| --- | --- | --- |
| 1 | 56 / 96 / 100% | 86 / 100 / 100% |
| 2 | 25 / 81 / 99% | 63 / 99 / 100% |
| 3 | 8 / 53 / 94% | 36 / 98 / 100% |
| 4 | 1 / 26 / 82% | 14 / 92 / 100% |

This is with nobody connected all day. If 10% are, the letter reaches 70% at 4 handshakes after one day. The right column lets all of the sender's friends carry a copy. #157 may allow fewer, and then it lies in between. After the key has arrived, changes come as fast as now. The time to ask and answer about dating comes on top and is not in the model.

Sizes, from the real code: keys for 5,000 people are about 0.7 MB. A profile with five photos is about 1.5 KB locked, against 1.1 KB open, without the signature and the photos themselves. A question about dating is about 6.4 KB, so 50 people a day are about 0.3 MB, and the same again for answers if all of them answer.

## What this does not solve

- **People within reach can copy and pass on.** A new key only protects what comes later.
- **An ex-friend often gets the new key through somebody else.** A shorter distance helps, or friends who also refuse them. They can no longer find the phone through the old key (#163). After a *warning* the friends know, so they can refuse. After a quiet *block* they do not, and telling them would give the block away.
- **Invitations and friendships stay public as numbers.** Whoever knows who one number is can see the numbers around it. The same number is on the record of the locked profile.
- **Internet addresses.** Phones in one area still connect to strangers. Connecting only to friends would hide it from them, not from the public phone book, and costs reach.
- **Timing** (#145). The numbers are locked, but a stranger still sees that a record changed.
- **#139 and #143** stay as they are.
- **The law.** Phones would carry photos they cannot see. Do not assume that this takes duties away. Ask a lawyer.

## Old and new versions

Tried: an old phone calls a record with a new field, or of a new kind, bad. After more than 20 bad ones it hangs up. So:

- `hi` gets a version number, which old phones ignore. Locked records go only to phones that have it.
- New phones never send or store open profiles, also not as a fallback. An old and a new phone do not see each other's profile.
- Open copies disappear by themselves: profiles after 14 days, friend cards after a year. That is why there is a clean start.

## Why not first ask every device for an invitation

A reviewer proposed it as a quick step: only give records to a device that signs with an invitation. It would keep strangers out with little code. But then every phone tells each stranger it connects to who it is, together with its internet address. Now that link is not given. While nobody uses the app, going straight to the lock is safer.

## Still to work out

1. **What to keep.** A phone chooses whom to keep by distance. Should it carry profiles it cannot open, and how many?
2. **An ended friendship** still counts as a handshake if there was an invitation. The key should follow friendships only.
3. **A backup.** The profile key has to be in it.
4. **How often a new key**, given the days it takes to arrive.
5. **The dating question:** how many a day, what a missing answer means, and who may carry it (#157).
6. **Closing the list of friends**, as a second step: `trust.js`, `sim/branches.c` and the backup.

## Done when

| Test | Result |
| --- | --- |
| The script of #161 | No name, photo, numbers or dating choice. Friends only as numbers |
| Someone in the circle, but further than the person chose | The same, with the normal app |
| A friend of a friend, with the friend offline after passing the key | Reads new changes |
| After a block, without friends in common | Cannot read new changes, and cannot find the phone with the old key |
| After a block, with a friend in common | Written down as it is, not hidden |
| Someone who dates | No friend, no friend in between and no stranger receives that, looking at what is really sent and stored |
| Someone who does not date, asked by someone who does | Does not answer, and the app shows nothing |
| Joining with a code, an introduction, putting back a backup | Work as now |
| An old and a new phone | No open profile goes out, and the app says to update |
| `sim/phone.js`, before and after | Data, memory and computing stay about the same |

## Order

1. Decision 1, and a check of the protocol by someone who did not write it.
2. Agree with #157 on two things: how to reach someone who is not a friend, and where `cl` goes.
3. Protocol: lock `p`, `s` and photos, take the name off `f`, hand the key on, and send a new one with #163's letters.
4. Protocol: the dating part. Steps 3 and 4 go into the same version.
5. Later: close the list of friends.

`core/room.js` is needed for 3 and 4 and also for #157, so not at the same time.
