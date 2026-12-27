# RFC: friends and dating each get a layer of their own

Status: proposal for the owner, Jeroen and Kevin. It changes nothing in `core/`. Issue: #161. This replaces the earlier version of this document, in which one locked profile travelled four handshakes from friend to friend.

**In short.** Friends and dating look separate in the app, but underneath they share one profile, one list of friends and one way of sending. Any device can collect all of it, without an invitation. The proposal:

- **Friends:** private and slower. Only friends can read your profile, and only friends carry what you send.
- **Dating:** open to each other and fast. Whoever turns it on joins a second network, of people who date. They see each other's dating card and pass things on for each other. A phone of someone who does not date is not in it and holds nothing of it.

## What the owner decided

| | Decision | When |
| --- | --- | --- |
| 1 | Between friends, only friends carry, and they keep copies for each other | 27 December 2026 |
| 2 | On the cards you look 4 handshakes far, and everyone can change it | 26 December |
| 3 | Friends in between may not find out that someone dates. This is core | 26 December |
| 4 | A clean start, with everyone on the new version at once | 26 December |
| 5 | Dating is liberal: profiles are available and matching is fast. It is a different trust boundary than friends, family or colleagues, for messages and photos too | 27 December, as his proposal |

**Still open for the owner.** 3 and 5 meet in one place. The phone of a friend who does not date holds nothing about your dating. The normal app never shows friends to each other on the cards. But **a friend who turns on dating themselves, with a changed app, can find you**, as on any dating app. Is that acceptable? The alternative is that your phone decides for each person who gets your card. That hides you better, but every step has to wait until both of you are online.

## What is wrong now

#161 has a script: a device without an account got every name, age, photo, job, friend list, inviter, chat count, and whom people want to date. And tried on `4fe8b4b`: Max does not date and is shown no cards. His phone still holds the profiles of his friends Anna and Ben, can read whom they look for, and kept a dating message between them (locked, without names).

## The two layers

| | Friends | Dating |
| --- | --- | --- |
| Whom do you trust? | People you know, one by one | Everyone who came in by invitation and turned on dating |
| Who can read your profile? | Your friends | Everyone who dates. The app shows it as far as you chose |
| What is in it? | Name, photos, what you want friends to see | A card of its own: name, age, photos, whom you look for |
| Who can read messages and chat photos? | Only the two of you | Only the two of you |
| Who carries them when one is away? | Friends, who keep copies (#157) | Any phone in the dating network, locked and without names |
| Can someone without an invitation get in? | No | No |
| How sure are you who it is? | A code, a yes, and numbers to compare | Nobody you know has checked, until you compare numbers |

**Both layers share only this:** invitations, keys, and friendships as numbers without names. They are needed to know who is in the circle and how many handshakes away someone is. Dating does not need more than that about who knows whom. Closing the friendships too is a later step, because `trust.js` needs them against piles of fakes.

**Friends.** A profile is locked with a key that goes only to friends, in the friend letter that already carries `nk`. It does not travel further, because outside dating no screen shows a profile of someone who is not a friend. When a friendship ends, a new key goes out with the letters of #163. A code request and an introduction carry a name themselves.

**Dating.** Whoever turns it on joins a second meeting point, with a separate line key. On that line two phones first show that they came in by invitation and that the line is theirs. Only then do they exchange cards and pass things on. This is close to what `core/sync.js` does now for everyone, but only among people who date. Turning dating off leaves the network, and the card expires with the others after 14 days.

What changes in it: a first message may no longer show who it is for, as it does now, and the numbers of open chats and answers move here from the public sheet.

**Chat photos** go straight between the two phones now. In the dating layer a photo could wait, locked, on some other dating phones. Not on all of them: that costs too much data. How many is still to be measured.

## Is someone in the middle?

**Changing keys on the way does not work.** Someone's number is made from their keys, and every card is signed.

**Copying a person does.** Tried with the real core code: Mia joins twice, with copies of Ben's and Anna's cards. Anna writes to the false Ben, Mia reads it and sends it to the real Ben as the false Anna. Neither of them notices.

| Way to find out | What it shows | Now |
| --- | --- | --- |
| **Compare numbers with a date** | In the test Anna and Ben see different numbers, so it is caught | Exists, but only for friends. A date gets "You're not friends yet" |
| **"These photos are also used by someone else"** | Anna's phone held both Bens, with the same photo. It is a warning, no proof: a photo that was changed a little is missed | Does not exist |
| Show that each step in between has compared numbers | More about the way to someone, not about the person | Not now: people would have to publish whom they checked |

I suggest the first two. Compare numbers in person, on the first date, or in a call where you see each other. **Not in the chat**, because whoever is in the middle can change them there. Matching numbers mean that nobody is in between. They do not mean that someone is honest about who they are.

The first one is small and changes nothing in what phones exchange, so it does not have to wait for the rest.

## Numbers

Models, not measurements on phones. They take for granted that phones find each other at once. The app is open 8 times a day for 5 minutes and nobody stays connected.

**Dating** (`sim/dating.c`), hours until half and 90% have it:

| People who date in the area | Who passes it on | A card or a like arrives | Like, like back and first message |
| --- | --- | --- | --- |
| 100 | nobody, both have to be online | 24 / 89 | 102 / 190 |
| 100 | **every dating phone** | **1 / 10** | **14 / 22** |
| 30 | every dating phone | 3 / 16 | 22 / 28 |
| 100, and only 60% of pairs can connect | nobody | 71 / never | 177 / never |
| 100, and only 60% of pairs can connect | every dating phone | 1 / 10 | 15 / 23 |

With 1,000 and 10,000 people it is about the same. The time that is left is mostly people who have to open the app. So the dating layer works from about 30 people on, and it also solves that two phones on mobile data often cannot connect.

**Friends** (`sim/readers.c`): a friend can read a change after 1 day in 56% of cases when it only goes directly, and in 86% when friends keep copies. After 3 days that is 96 and 100%. `sim/carry.c` compares other ways.

## What this does not solve

- **Whoever dates can copy the cards of others who date**, with a changed app. An invitation is needed, so it is someone's guest, but it is not prevented.
- **Someone can find out that your internet address is in the dating network.** Its meeting point is in the public phone book, and other dating phones connect to you. A friend with technical skill who knows your address could recognise it.
- **Times and sizes.** Dating phones see that something locked came by, how large it is and from which line.
- **Friendships as numbers stay public**, and the number on a dating card is the same one.
- **An ex-friend keeps what they had**, and a removed date keeps your messages and photos.
- **Strangers' phones hold locked photos they cannot see.** Do not assume that this takes duties away. Ask a lawyer.
- **#139 and #143** (floods) matter more in a network where everyone passes things on.

## Old and new versions

Tried: an old phone calls a record in a new form bad, and hangs up after more than 20. It ignores a version number in `hi`. There is a clean start, so new phones use new meeting points, never send or store open profiles, and do not fall back. An old and a new phone do not meet.

## Done when

| Test | Result |
| --- | --- |
| The script of #161 | No name, photo, card or choice. Friendships only as numbers |
| The phone of a friend who does not date | Holds nothing about anyone's dating, looking at what is really stored and received |
| A device without an invitation, at the dating meeting point | Gets nothing |
| A friend who dates too, with the normal app | Does not see you on the cards |
| Mia in the middle | Anna and Ben see different numbers |
| After a friendship ends | Cannot read new changes |
| `sim/phone.js`, before and after | Data, memory and computing stay about the same |

## Order

1. Compare numbers with a date. Small, on its own.
2. The owner's answer to the open question, and a check of this protocol by someone who did not write it.
3. Protocol: the dating network. It keeps most of today's code and takes dating away from everyone else.
4. Protocol: the locked profile for friends, together with the carriers of #157.
5. The warning about photos.
6. Later: close the list of friendships.

`core/room.js` is needed for all of them, and #188, #189 and #192 are open on it. So one at a time.
