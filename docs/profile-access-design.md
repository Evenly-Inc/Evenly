# Friends and dating each get a layer of their own

Status: the plan, with the owner's decisions of 26 and 27 December 2026. **Nothing of it is built yet**, apart from comparing numbers. Before the core changes, someone who did not write this has to check the protocol. Issue: #161. This replaces the earlier version of this document, in which one locked profile travelled four handshakes from friend to friend.

**In short.** Friends and dating look separate in the app, but underneath they share one profile, one list of friends and one way of sending. Any device can collect all of it, without an invitation. The plan:

- **Friends:** private and slower. Only friends can read your profile, and only friends carry what you send.
- **Dating:** open to each other and fast. Everyone who dates can read each other's dating card. **Every phone helps to pass things on, also of friends who do not date**, but in locked boxes without a name. So the friend in between is the link, and does not find out for whom or what.

## What the owner decided

| | Decision | When |
| --- | --- | --- |
| 1 | Between friends, only friends carry, and they keep copies for each other | 27 December 2026 |
| 2 | On the cards you look 4 handshakes far, and everyone can change it | 26 December |
| 3 | The normal app never shows a friend that you date. It is no promise: someone who changes the app can find out. The owner accepts that as a low risk, and the app says so plainly (softer than on 26 December) | 27 December |
| 4 | A clean start, with everyone on the new version at once | 26 December |
| 5 | Dating is liberal: profiles are available and matching is fast. It is a different trust boundary than friends, family or colleagues, for messages and photos too | 27 December, as his proposal |
| 6 | Phones of friends who do not date do help to pass on what people who date send. An earlier version of this document left them out. That was a mistake | 27 December |
| 7 | A code works once, for at most 24 hours. The earliest registration wins. Nobody is expelled when a number was used twice (#235) | 27 December |
| 8 | Evenly is for people who date. So do not count on many phones of people who do not (agreed with Jeroen) | 27 December |

The way someone could find out: change the app, and turn on dating, because then they get the key that opens the cards.

## What is wrong now

#161 has a script: a device without an account got every name, age, photo, job, friend list, inviter, chat count, and whom people want to date. And tried on `4fe8b4b`: Max does not date and is shown no cards. His phone still holds the profiles of his friends Anna and Ben, can read whom they look for, and kept a dating message between them (locked, without names).

## The two layers

| | Friends | Dating |
| --- | --- | --- |
| Whom do you trust? | People you know, one by one | Everyone who came in by invitation and turned on dating |
| Who can read your profile? | Your friends | Everyone who dates. The app shows it as far as you chose |
| What is in it? | Name, photos, what you want friends to see | A card of its own: name, age, photos, whom you look for |
| Who can read messages and chat photos? | Only the two of you | Only the two of you |
| Who carries them when one is away? | Friends, who keep copies (#157) | Every phone in the circle, of people who date or not, locked and without names |
| Can someone without an invitation get in? | No | No |
| How sure are you who it is? | A code, a yes, and numbers to compare | Nobody you know has checked, until you compare numbers |

**Both layers share only this:** invitations, keys, and friendships as numbers without names. They are needed to know who is in the circle and how many handshakes away someone is. Dating does not need more than that about who knows whom. Closing the friendships too is a later step, because `trust.js` needs them against piles of fakes.

**Friends.** A profile is locked with a key that goes only to friends, in the friend letter that already carries `nk`. It does not travel further, because outside dating no screen shows a profile of someone who is not a friend. When a friendship ends, a new key goes out with the letters of #163. A code request and an introduction carry a name themselves.

**Dating.** Cards, likes, first messages and chats travel as boxes. On the outside a box has no name, only a label that the receiver recognises, as chat messages have now. Every phone keeps some and passes them on, close to what `core/sync.js` does now.

- *A message* opens only for the one it is for.
- *A card* opens for everyone who dates, with a dating key. You get that key when you turn on dating, from the phone of someone who dates, after your phone has shown that you came in by invitation.

What changes: a first message may no longer show who it is for, as it does now. The numbers of open chats and answers go into the card.

**The friend in between** does nothing for it and is told once, plainly: "Your phone also passes on locked messages for people who date. It cannot read them or see who they are from." That is Jeroen's friend in a relationship in #190, as far as he has Evenly. He is also a handshake on the way, as now.

**Three things that are not solved yet:**

1. *The first phone.* A friend's phone that gets a box straight from you knows that you sent something. So boxes for friends and for dates must look the same, and phones could send an empty one now and then. Boxes for friends stop at friends and boxes for dates go on, and that difference may not show either.
2. *Getting the dating key* without a friend noticing that you ask for it.
3. *Floods.* A phone cannot check who made a box without a name. It needs work to make one, and a fixed part of the storage, so that rubbish does not push out the rest (#139, #143).

**Chat photos** go straight between the two phones now. In the dating layer a photo could wait, locked, on some other phones. Not on all of them: that costs too much data. How many is still to be measured.

## Is someone in the middle?

**Changing keys on the way does not work.** Someone's number is made from their keys, and every card is signed.

**Copying a person does.** Tried with the real core code: Mia joins twice, with copies of Ben's and Anna's cards. Anna writes to the false Ben, Mia reads it and sends it to the real Ben as the false Anna. Neither of them notices.

| Way to find out | What it shows | Now |
| --- | --- | --- |
| **Compare numbers with a date** | In the test Anna and Ben see different numbers, so it is caught | Existed for friends only. For dates in #227 |
| **"These photos are also used by someone else"** | Anna's phone held both Bens, with the same photo. It is a warning, no proof: a photo that was changed a little is missed | Does not exist |
| Show that each step in between has compared numbers | More about the way to someone, not about the person | Not now: people would have to publish whom they checked |

The first two are in the plan. Compare numbers in person, on the first date, or in a call where you see each other. **Not in the chat**, because whoever is in the middle can change them there. Matching numbers mean that nobody is in between. They do not mean that someone is honest about who they are.

## Numbers

Models, not measurements on phones. They take for granted that phones find each other at once. The app is open 8 times a day for 5 minutes and nobody stays connected.

**Dating** (`sim/dating.c`), hours until half and 90% have it:

| In the area | Who passes it on | A card or a like arrives | Like, like back and first message |
| --- | --- | --- | --- |
| any number | nobody, both have to be online | 24 / 89 | 102 / 190 |
| 10 people who date, nobody else | those 10 phones | 13 / 26 | 45 / 64 |
| 10 who date and 10 who do not | all 20 | 4 / 18 | 26 / 41 |
| 10 who date and 30 who do not | all 40 | 2 / 12 | 19 / 25 |
| 10 who date and 90 who do not | all 100 | 1 / 10 | 14 / 22 |
| 10 who date, and only 60% of pairs can connect | those 10 phones | 22 / 41 | 61 / 78 |

**Plan with the row of 10 people who date and nobody else.** Jeroen expects that almost nobody has Evenly without dating. The design does not need them: what counts is how many phones there are, not who dates. 20 people who date do as well as 10 who date and 10 who do not. The model treats every phone the same, and assumes that each is opened as often and wants to help. Above 100 phones it hardly gets faster. The time that is left is mostly people who have to open the app. **Not measured:** the data and battery this costs.

**Friends** (`sim/readers.c`): a friend can read a change after 1 day in 56% of cases when it only goes directly, and in 86% when friends keep copies. After 3 days that is 96 and 100%. `sim/carry.c` compares other ways.

## What this does not solve

- **Whoever dates can copy the cards of others who date**, with a changed app. An invitation is needed, so it is someone's guest, but it is not prevented.
- **Someone can find out that your internet address asks for the dating key**, depending on how point 2 above is solved.
- **Times and sizes.** Every phone sees that a box came by, how large it is and from which line. Whoever counts them for long may guess something.
- **Friendships as numbers stay public**, and the number on a dating card is the same one.
- **An ex-friend keeps what they had**, and a removed date keeps your messages and photos.
- **Strangers' phones hold locked photos they cannot see.** Do not assume that this takes duties away. Ask a lawyer.
- **#139 and #143** (floods) matter more when boxes have no name.

## Old and new versions

Tried: an old phone calls a record in a new form bad, and hangs up after more than 20. It ignores a version number in `hi`. There is a clean start, so new phones use new meeting points, never send or store open profiles, and do not fall back. An old and a new phone do not meet.

## Done when

| Test | Result |
| --- | --- |
| The script of #161 | No name, photo, card or choice. Friendships only as numbers |
| The phone of a friend who does not date | Holds boxes, and cannot tell whose they are, what is in them, or that they are for dating |
| A device without an invitation | Gets no dating key, and no box it can read |
| A friend who dates too, with the normal app | Does not see you on the cards |
| Mia in the middle | Anna and Ben see different numbers |
| After a friendship ends | Cannot read new changes |
| `sim/phone.js`, before and after | Data, memory and computing stay about the same |

## Order

1. Compare numbers with a date (#227).
2. A check of this protocol by someone who did not write it, with the three points that are not solved yet.
3. Protocol: boxes without names, the dating key, and cards that only open with it. It keeps most of today's way of passing on.
4. Protocol: the locked profile for friends, together with the carriers of #157.
5. The warning about photos.
6. Later: close the list of friendships.

`core/room.js` is needed for all of them, so one at a time, and together with the clean-up steps of #229.
