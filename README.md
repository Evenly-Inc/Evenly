# Evenly

A dating app for Android and iPhone, to meet people through people you know. There is no company and no server: every phone that installs it stores, checks and passes on a share of the network. No accounts, ads or fees.

## What people get

- You join through a friend's invitation. Your friend sees who used the code and decides.
- Friends can chat and introduce friends to each other.
- A date can become a friend, during the chat or after it ended, when both choose it.
- Anyone you chat with, friend or date, can compare numbers with you, to be sure nobody sits in between.
- Dating is the default, and a choice: "Not dating now" is always there. Only people who date see each other on the cards. Friends only get each other's card when both include their friends. Someone with a modified app could find out that a friend dates, so we do not promise that they can't.
- You choose how close and how far to look, counted in handshakes from you: from your friends, or only from friends of friends or further, up to your whole circle. It decides whom you see. People closer to you can still get your card. Every new friendship changes the distances by itself.
- Photo profiles you swipe through. Likes stay secret until they are returned, and then it is a match.
- Someone you pass stops getting your card after a few days. Evenly doesn't tell them why. "Show again" takes it back.
- On every profile: how many people are waiting for an answer, open chats, chats started this week, and how often the person answers.
- On your own page, privately: who looked, who wrote, and a tip. Where you rank for popularity, starting chats and answering is off until you ask for it.
- No limits on writing, chatting or liking. Attention is spread by showing how busy someone is and how likely an answer is, and by putting people who are already busy later in the order. A profile that was not renewed for over 8 days comes last, because its owner is probably not using the app any more.

## How it works without a server

| Question | Answer |
| --- | --- |
| How do phones find each other? | Through the public Hyperswarm phone book (a distributed hash table). Everyone in one area, about 40 km around a town, shares a topic. While there are few people, the whole of the Netherlands is one area. |
| Who keeps what? | Each phone keeps the people nearest to it in handshakes, as signed records, however large the network gets. Friends and their friends come at once. Whoever lets in a great many people does not get more room for it: they share one part, so a flood of fake accounts cannot push out real people. The rest starts at 1,500 people and grows by 500 a day to 5,000, so nobody has to download it all at once. Each phone refuses records that break the rules. |
| How does news from my neighbourhood reach me? | Phones look for their friends and for the friends of their friends. If the friend in between is offline, news still passes. They first tell each other in short what they hold, then ask only for what they lack. |
| Where are photos kept? | On the phones of people who see them that day. A photo is named by its hash, so nobody can swap it. |
| How is popularity worked out? | Each phone counts the same public, anonymous "someone wrote to this person" records. Chats started and open chats are reported by the person's own phone. |
| Who can read messages? | Only the two people. With both online they travel phone to phone. Otherwise other phones carry them encrypted for up to 14 days and delete them on delivery. The sender's phone keeps trying until they arrive. |
| What stops cheating? | Every record is signed. The receiver's phone voids first messages that are forged or repeated, so a flood cannot make someone look busy for longer than until their phone is next online. Letters whose sender is still unknown wait up to three days. In such a flood every phone keeps a different part, and the sender always keeps their own, so a real one is not pushed out. If one invitation is used for two people, only the earliest counts, on every phone. |

`core/` is all of this in JavaScript, shared by both apps. `ui-src/` is the interface. `android/` and `ios/` are thin native shells.

## Trust

The model follows the ideas of [TrustNet](https://github.com/cblgh/trustnet): no global score, trust passes along and fades, and each phone has its own view. Its library is not used, because TrustNet publishes who trusts whom, and warnings here are private.

- **Invitations.** Someone's identity contains the identity of whoever invited them, so nobody can hide or change that. Someone can let in 10 new people, and 10 more every month. Newcomers wait one day before inviting. People only see each other when their chains lead to the same start.
- **A code works once, for 24 hours.** The first one to use it is shown to whoever made it, who says yes or no. Everyone after that reads that the code was used and whom to ask for a new one. After a no the code is dead. What counts is when the code is used: the yes may come later.
- **Numbers.** Two people who chat see the same 24 digits, 12 for each identity, slowed down with Argon2id. Reading them to each other in person or on a call shows that nobody sits in between. It does not show that a date is honest about who they are.
- **Introductions.** You can bring two friends together through your encrypted chats. They get each other's identity from you, and both have to agree. A card shows how many of your friends know someone.
- **Friends** shorten distances but let nobody in. A friendship counts when both sides signed it.
- **Blocking** affects one person. **Warning** also tells your friends, inside the encrypted chats. A bad experience counts half for people that person invited, a quarter for whoever invited them, and less with every step. One friend's warnings alone cannot make somebody disappear, also not by warning about the people around them. When a friendship ends, your phone changes the key by which friends find it, so an ex-friend cannot see any more when you are online.
- No branch of the invitation tree gets more than a third of your day while others are waiting.
- **The cards follow the routes from you.** Everyone passes on one part of your attention, divided over the people one step further. So thousands of fakes have to share the parts of the few real people who let them in, also when their own network looks human. Whoever gets less than an eighth of what is usual comes later on the cards. Nobody is hidden. `sim/cards.cpp` compares this with other ways, and shows what it can not do: far away in a small network there are hardly any real people, so there the cards are mostly fakes either way.
- **One invitation, one person.** If the same invitation is ever used for two people, the earliest one counts on every phone. The other reads that they need a new one. Nobody is expelled for it.

## Encryption

Every signature is both Ed25519 and ML-DSA-44, and both must be valid. Every sealed message uses X-Wing (X25519 and ML-KEM-768). An attacker has to break both of each pair. Every chat message is locked with a key of its own, made from the secret the two people share, who sends it and its number. So a phone that passes messages on cannot swap, repeat or redate them. Two limits:

- The connections between phones (Hyperswarm) only use the older kind. If that is broken, someone could see who connects to whom, not what they write.
- To save battery, a phone checks the older signature when it stores a record and the newer one just before it shows that person.

## Large networks

Measured with `sim/`, on a server processor. Phones are slower.

| One phone, real app code, 40,000 people offered | First day | After a week |
| --- | --- | --- |
| People kept | 1,500 | 5,000 |
| Possible matches found | 747 | 2,477 |
| Downloaded in total, without photos and updates | 53 MB | 139 MB |
| Storage | 50 MB | 133 MB |
| Memory for the records | 84 MB | 184 MB |
| Reading everything at the start | 0.2 s | 0.6 s |
| Working out all distances | 8 ms | 31 ms |

With a friend who lets in 5,000 fake accounts, such a phone keeps 1,022 of them and 1,993 possible matches. If only distance counted, that would be 4,399 fakes and 299 matches. `sim/branches.c` compares this for other distances, and shows why the speed of growth is not used: whoever makes the fakes also writes the dates.

Staying up to date with 5,000 people takes about 9 MB a day (`sim/updates.js`, without photos and messages). News of friends, chats and the people on today's cards comes at once. For everyone else a phone waits until what it has is five days old.

One person takes about 27 KB, nearly all of it signatures and keys. So 150,000 people would take about 4 GB.

`sim/scale.c` models the whole network: a million people, 8 friends each, a quarter of the phones on at any time, and each keeping only 500 people. After 36 rounds, starting from nothing, phones held 97.7% of everyone closer than their outer ring. With only random connections inside an area this hardly works, which is why phones look for friends of friends.

This is a model, not a test with real phones, bad reception and battery saving.

## Try it on a computer

    npm install
    npm test                      # real peers on a local network, including cheats and offline delivery
    npm run ui && node tools/preview.js 3    # three people at localhost:4100, 4101 and 4102
    gcc -O3 -march=native -fopenmp sim/scale.c -o scale -lm && ./scale gossip 30000 1000 8 36
    node test/engine.test.js      # short; also runs in Bare, the engine on the phones
    node sim/phone.js 3000 && node --expose-gc sim/phone.js 3000    # the first run makes the people

[Run a two-operator messaging test in the browser preview](tools/messaging-pilot.md).

## Build for Android

Needs Node 22, Java 17 and the Android SDK with NDK 30.0.16248370. Gradle downloads Bare, and refuses it when its checksum is not in `android/gradle/verification-metadata.xml`. After an update of Bare, run `./gradlew --write-verification-metadata sha256 assembleRelease` and check the change.

    npm install
    cd android && ./gradlew assembleRelease

Without a key of your own, the app is signed with a test key, which differs on every computer.

**While developing**, GitHub signs all builds, also those of branches, with one development key, so that a new build installs over the last one and keeps the account and chats. It is a repository secret called `ANDROID_DEV_KEYSTORE_BASE64`. To make another one:

    keytool -genkeypair -keystore dev.jks -storetype PKCS12 -storepass evenly-dev -alias evenly -keyalg RSA -keysize 2048 -validity 10000 -dname CN=Evenly-development
    base64 -w0 dev.jks

Everyone who can push a branch can use this key, so do not give builds signed with it to other people. Changing to the permanent key below means installing the app again once.

For real releases, make one key and keep it safe, because updates only install over an app signed with the same key:

    keytool -genkeypair -v -keystore evenly.jks -alias evenly -keyalg RSA -keysize 4096 -validity 10000

Set `EVENLY_KEYSTORE` and `EVENLY_KEYSTORE_PASSWORD` when building yourself. To let GitHub sign what is in `main`:

1. In the repository, open Settings, Environments, New environment, and call it `release`.
2. Under Deployment branches and tags, choose Selected branches and tags, and add `main`. Then no other branch can read the key.
3. Add two environment secrets: `ANDROID_KEYSTORE_BASE64` (what `base64 -w0 evenly.jks` prints, on a Mac `base64 -i evenly.jks`) and `ANDROID_KEYSTORE_PASSWORD`.

Never put the key or the password in the repository, in an issue or in a chat. If either is lost, nobody can update the app any more.

## Build for iPhone

Apple only allows this on a Mac with Xcode 16.3 or newer.

    npm install && brew install xcodegen
    npm run ios:prepare && open ios/Evenly.xcodeproj

Choose your team under Signing, connect the iPhone and press Run. No Mac: push this folder to a GitHub repository. The included workflows build the Android app on GitHub's machines. For an unsigned iPhone app, start the Nightly workflow by hand and choose iphone. The unsigned file still has to be signed with an Apple ID before it installs.

## Keep an area alive

Records only exist while some phone holds them. Anyone can leave a spare computer on as a keeper. It has no special powers and cannot read messages. It holds profiles without their photos, and locked messages until they arrive, for 14 days at most:

    npm run keeper -- "Town, NL"

## Known limits

- **Not tested in the wild.** Tests cover a few dozen real nodes on a local network, simulations, and an Android emulator.
- **It needs people.** With few phones online at the same moment, records and photos arrive late or not at all.
- **Two phones on mobile data** often cannot connect to each other directly. One on Wi-Fi, a third phone or a keeper solves it.
- **First contact.** A new phone reaches the network through well-known public addresses, by default those of Hyperswarm. They do not store or see profiles. To use your own, put a list in `bootstrap.json` in the app's data folder.
- **iPhone pauses apps in the background.** Waking one needs Apple's push servers, so messages arrive when the app is opened. Android has an optional "Stay connected" switch.
- **Trust starts with you.** A friend who lets in anyone, or acts in bad faith, cannot be prevented, only blocked and warned about. Age and identity are what people say they are. There is no moderator to appeal to.
- **Phones hold other people's photos.** There is no screening. Get legal advice before a public launch: hosting, child-safety and data-protection duties may apply to whoever publishes the app and possibly to users.
- **App stores** ask for a named publisher, moderation and a contact for dating apps.
- **Internet addresses are visible** to the phones you connect to.
- **Chats have no forward secrecy.** Someone who copies the identity off a phone could read old captured messages.
- **Fake identities** need a real person who invites them. Someone can also start a circle of their own full of fakes. It stays invisible to yours until someone in your circle becomes friends with one of them. Then all of them together share the small part of the attention that comes through that one friendship, and they are gone again when it ends.
- **A pass can be read by a modified app.** To take your card away, your phone has to tell theirs. That letter is sealed, comes 1 to 4 days later and shows nothing in Evenly. Someone who changes the app on their own phone could still list who passed them. People with an older version go on getting your card.
- **Friendships can be looked up.** The app shows only the number of handshakes, but phones near someone store the links, so a modified app could list them.
- **Circles are linked by friendships.** Two people from different circles who become friends bring the people around them within reach of each other. When the last friendship between the circles ends, they are apart again. Chats and friendships that people already have stay.
- **Messages to someone offline** are carried by other phones. In a very busy area the space for that can run out, and then both phones have to be online at the same moment.
- Self-reported numbers (chats started, open chats) can be falsified by a modified app, within fixed limits.
- The cryptography uses libsodium but the protocol has not been independently reviewed.

## Licences

Evenly: AGPL-3.0-or-later. noble-post-quantum and noble-hashes: MIT. Hyperswarm: MIT. Bare and Bare Kit: Apache-2.0. Figtree: SIL Open Font License. Town names: GeoNames, CC BY 4.0.
