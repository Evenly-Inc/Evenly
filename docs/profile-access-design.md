# RFC: only people within reach can read a profile

Status: proposal for the owner, Jeroen and Kevin. It changes nothing in `core/`. Issue: #161. Code read and tested: `ecad274`.

**In short.** Today any device can collect the profiles of an area, without an invitation. The proposal is to lock profiles, and to let the key travel from friend to friend, as far as the person chose. Any phone may still carry the locked profile, so it keeps arriving when friends are offline.

This stops strangers. It does not stop somebody within reach who copies what they may read.

## Decisions for the owner

| | Question | Advice |
| --- | --- | --- |
| 1 | May any phone carry a **locked** profile, or only friends? | Any phone. With friends only, every change would travel as slowly as a new key does in the second table below |
| 2 | How far can a new profile be read? It is 6 handshakes now | 4, and everyone can change it. It matters little while there are few people |
| 3 | May the friends in between find out that someone dates? | No. That needs step 3 below, which costs data and time |
| 4 | Start clean, with everyone on the new version at once? | Yes, before the trial with friends. Old phones cannot take part, see "Old and new versions" |

## What is wrong now

`_message` answers any device that says hello, and `give` (`core/sync.js`) hands over what it asks for. #161 has a script: a device without an account got every name, age, photo, job, friend list, inviter, chat count, and whether and whom people want to date.

## The proposal

**1. Lock the profile.** Everyone has a random profile key. These parts are locked with it, using the `lock` we already have:

| Record | Stays readable for all | Locked |
| --- | --- | --- |
| `p` profile | who it belongs to, date, hashes of the locked photos | everything else |
| `f` card | keys, who invited them | name, list of friends |
| `s` numbers | what happened to first messages (`cl`) | open chats, chats started |
| photos | the locked file, named by its hash | the picture. Its key is in the profile |
| `v` invitation, `x` proof of cheating | all of it: every phone has to check these | nothing |

The signature covers the locked record, so any phone can still check who made it. The record also names a hash of the key, inside the signature, so a wrong key is recognised. Sizes are rounded up. After opening, a phone checks the rules it now checks before storing, such as 18 and over.

`m`, `h`, `g`, `l`, `d` and `q` are messages, first messages, likes, looks, receipts and code requests. Who may carry those is for #157. This proposal does not change that.

**2. Hand the key on.** A friend gets it in the friend letter, which already carries `nk`. From there it goes over the direct line between two friends (`here` already proves who is on it): "this person, this key, this many handshakes left". It is locked with the key of their chat as well, because the line itself only uses the older kind of encryption. Each phone takes one off and stops at zero. Whoever chose their whole circle has no end.

A first message or like carries the sender's own key inside, because the receiver may not have it yet. A code request carries the name and photo, locked for the one who made the code. Otherwise nobody can see who is knocking.

**3. Dating separately.** Whether you date, whom you look for and what you hope for get a lock of their own. Everyone has this part, at the same size, so having it says nothing.

- *First version:* the same people can read it as the profile. That already stops strangers.
- *Second version, if the answer to 3 is no:* the key does not travel through friends. Your phone gives it directly to someone who dates too and shows theirs first, and never to a friend.

No version can hide it from someone within reach who says they date as well. They have to do so under their own name.

**4. When a friendship ends or you block someone:** a new profile key and a new `nk` (#122), at once, to the friends who remain. Others keep seeing the last version until the new key reaches them. A phone also makes a new key now and then, so that people who drifted out of reach do not keep it.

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

| Handshakes | Nobody stays connected: 1 / 3 / 7 days | 10% stay connected: 1 / 3 / 7 days |
| --- | --- | --- |
| 1 | 56 / 96 / 100% | 80 / 98 / 100% |
| 2 | 25 / 81 / 99% | 58 / 91 / 100% |
| 3 | 8 / 53 / 94% | 33 / 74 / 97% |
| 4 | 1 / 26 / 82% | 14 / 51 / 90% |

The key only moves when two friends are online at the same moment here. After that, changes arrive as fast as now.

Sizes, from the real code: keys for 5,000 people are about 0.7 MB. A full profile with 150 friends takes about 15 KB locked, against 11 KB open. For the second version of step 3, one letter is 6.4 KB, so 543 people are about 3.5 MB each way.

## What this does not solve

- **People within reach can copy and pass on.** A new key only protects what comes later.
- **An ex-friend often gets the new key through somebody else.** Only #122, a shorter distance, or friends who also refuse them helps. After a *warning* the friends know, so they can refuse. After a quiet *block* they do not, and telling them would give the block away.
- **The invitation tree stays public**, without names. Whoever knows who one number is can see who invited them.
- **Internet addresses.** Phones in one area still connect to strangers. Connecting only to friends would hide it from them, not from the public phone book, and costs reach.
- **Timing** (#145). The numbers are locked, but a stranger still sees that a record changed.
- **#124, #139, #140, #143, #144** stay as they are.
- **The law.** Phones would carry photos they cannot see. Do not assume that this takes duties away. Ask a lawyer.

## Old and new versions

Tried on `ecad274`: an old phone calls a record with a new field, or of a new kind, bad. After more than 20 bad ones it hangs up. So:

- `hi` gets a version number, which old phones ignore. Locked records go only to phones that have it.
- New phones never send or store open profiles, also not as a fallback. An old and a new phone do not see each other's profile.
- Open copies disappear by themselves: profiles after 14 days, friend cards after a year (#147). That is why a clean start is better.

## Still to work out

1. **Distance and fair shares.** `trust.js` uses everyone's friend list. Some lists will now be closed. Does the number of handshakes a key travelled do instead, and does the protection against piles of fakes (`sim/branches.c`) hold? An invitation also counts as a handshake, even after that friendship ended. The key should follow friendships only.
2. **What to keep.** A phone chooses whom to keep by distance. Should it carry profiles it cannot open, and how many?
3. **A backup.** It reads your last card from other phones to find your friends. The profile key has to come back from the backup, or that card stays closed.
4. **How often a new key**, given the days it takes to arrive.

## Done when

| Test | Result |
| --- | --- |
| The script of #161 | No name, photo, friends, numbers or dating choice |
| Someone in the circle, but further than the person chose | The same, with the normal app |
| A friend of a friend, with the friend offline after passing the key | Reads new changes |
| After a block, without friends in common | Cannot read new changes, cannot find the phone |
| After a block, with a friend in common | Written down as it is, not hidden |
| Someone who does not date | Looks the same to a stranger as someone who does |
| Joining with a code, an introduction, putting back a backup | Work as now |
| An old and a new phone | No open profile goes out, and the app says to update |
| `sim/phone.js`, before and after | Data, memory and computing stay about the same |

## Order

1. **Now, on its own:** say on the screens what others can read, and for how long (#147).
2. Agree on this document, and have someone who did not write it check the protocol.
3. Protocol: lock `p`, `f`, `s` and photos, and hand the key on. One pull request.
4. #122, with the new profile key in the same letters.
5. The second version of the dating part, if the owner wants it.

`core/room.js` is needed for 3 and 4 and also for #157, so not at the same time.
