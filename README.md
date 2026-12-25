# Evenly

> **Work in progress: version 0.2.** The network core and its tests are done: invitations, friends, distance in handshakes, fading blocks, hybrid post-quantum encryption, and storage that stays small in a large network. The screens in `ui-src` are still those of 0.1 and do not know these features yet, so **do not install a build of this commit**. The rest of this README also still describes 0.1.

A dating app for Android and iPhone with no company and no server. Every phone that installs it stores, checks and passes on a share of the network. There are no accounts, ads or fees.

## What people get

- Photo profiles you swipe through. Likes stay secret until they are returned, and then it is a match.
- On every profile: how many people are waiting for an answer, open chats, chats started this week, and how often the person answers.
- On your own page, privately: who looked, who wrote, and where you rank for popularity, starting chats and answering.
- Limits that spread attention: 3 first messages a day, 5 people waiting per person, 4 open chats, and up to 20 new people a day in an order that does not favour popular profiles.

## How it works without a server

| Question | Answer |
| --- | --- |
| How do phones find each other? | Through the public Hyperswarm phone book (a distributed hash table). Everyone in one area, about 40 km around a town, shares a topic. |
| Where are profiles kept? | On every phone in the area, as small signed records. Each phone refuses records that break the rules. |
| Where are photos kept? | On the phones of people who see them that day. A photo is named by its hash, so nobody can swap it. |
| How is popularity worked out? | Each phone counts the same public, anonymous "someone wrote to this person" records. Chats started and open chats are reported by the person's own phone. |
| Who can read messages? | Only the two people. With both online they travel phone to phone. Otherwise other phones carry them encrypted for up to 7 days and delete them on delivery. |
| What stops cheating? | First messages use tickets issued once a day. Spending one twice cancels both. Issuing extra tickets produces a proof, and every phone then drops that person. |

`core/` is all of this in about 800 lines of JavaScript, shared by both apps. `ui-src/` is the interface. `android/` and `ios/` are thin native shells.

## Try it on a computer

    npm install
    npm test                      # real peers on a local network, including cheats and offline delivery
    npm run ui && node tools/preview.js 3    # three people at localhost:4100, 4101 and 4102

## Build for Android

Needs Node 22, Java 17 and the Android SDK.

    npm install && tools/fetch-android-runtime.sh
    cd android && ./gradlew assembleRelease

Without a key of your own, the app is signed with a test key. For real releases, make one key and keep it safe, because updates only install over an app signed with the same key:

    keytool -genkeypair -v -keystore evenly.jks -alias evenly -keyalg RSA -keysize 4096 -validity 10000

Set `EVENLY_KEYSTORE` and `EVENLY_KEYSTORE_PASSWORD` when building, or add `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD` as repository secrets.

## Build for iPhone

Apple only allows this on a Mac with Xcode 16.3 or newer.

    npm install && brew install xcodegen
    npm run ios:prepare && open ios/Evenly.xcodeproj

Choose your team under Signing, connect the iPhone and press Run. No Mac: push this folder to a GitHub repository. The included workflow builds the Android app and an unsigned iPhone app on GitHub's machines. The unsigned file still has to be signed with an Apple ID before it installs.

## Keep an area alive

Records only exist while some phone holds them. Anyone can leave a spare computer on as a keeper. It has no special powers and cannot read messages:

    npm run keeper -- "Town, NL"

## Known limits

- **It needs people.** With few phones online at the same moment, records and photos arrive late or not at all.
- **Two phones on mobile data** often cannot connect to each other directly. One on Wi-Fi, a third phone or a keeper solves it.
- **First contact.** A new phone reaches the network through well-known public addresses, by default those of Hyperswarm. They do not store or see profiles. To use your own, put a list in `bootstrap.json` in the app's data folder.
- **iPhone pauses apps in the background.** Waking one needs Apple's push servers, so messages arrive when the app is opened. Android has an optional "Stay connected" switch.
- **Nobody is verified.** Age and identity are what people say they are. Reports warn others after three and hide a profile after five, which a determined group could abuse. There is no moderator to appeal to.
- **Phones hold other people's photos.** There is no screening beyond reports. Get legal advice before a public launch: hosting, child-safety and data-protection duties may apply to whoever publishes the app and possibly to users.
- **App stores** ask for a named publisher, moderation and a contact for dating apps.
- **Internet addresses are visible** to the phones you connect to.
- **Chats have no forward secrecy.** Someone who copies the identity off a phone could read old captured messages.
- **Many fake identities.** Creating one costs a little computing time, and nothing more.
- Self-reported numbers (chats started, open chats) can be falsified by a modified app, within fixed limits.
- The cryptography uses libsodium but the protocol has not been independently reviewed.

## Licences

Evenly: AGPL-3.0-or-later. Hyperswarm: MIT. Bare and Bare Kit: Apache-2.0. Figtree: SIL Open Font License. Town names: GeoNames, CC BY 4.0.
