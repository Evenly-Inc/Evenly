# RFC: Trusted friends and explicitly authorized hubs for offline delivery

Status: proposal, not implementation. The intended default is **trusted relays only**, with no automatic fallback to unrelated peers.

## Goals and existing behavior

Today, an established chat uses end-to-end encrypted mail. If the recipient is online, delivery can be direct; otherwise mail records can be distributed through unrelated peers. A relay cannot normally decrypt a message, but it can retain ciphertext indefinitely, regardless of expiry or deletion requests. This creates a collection risk and metadata exposure. The invitation/social graph, public geographic discovery, and the message transport graph are different things.

Retain decentralized discovery and direct encrypted chat. Minimize the number of devices offered private mail without requiring anyone to run a centralized service. Allow a friend-operated always-online computer, e.g. a Raspberry Pi, to improve delivery availability by explicit consent.

## Product rules

1. **Direct delivery remains available to the intended recipient** of a permitted chat or first contact, regardless of whether that recipient is already a friend. This is not third-party relaying.
2. **Offline third-party relaying defaults to the sender's own trusted friends.** An invitation ancestor, nearby profile, friend of a friend, group member or peer discovered through the DHT does not by itself qualify. A friend must be an established mutually accepted friendship with an authenticated peer identity, not merely a name or a locally selected profile. Respect blocks/revocations.
3. **Explicit trusted hubs** are optional. A user may grant a specific device identity the ability to carry their encrypted messages, for example a friend's Pi; require separate affirmative enrollment, authenticated identity/fingerprint confirmation, a recognizable device label, and the ability to see and revoke the grant. Being someone's hub or knowing its operator does not automatically authorize it for every other user. The hub gets no chat private keys, identity seed or history decryption rights.
4. Authorized carriers may hold opaque mail for the intended recipient and deliver to that recipient after authentication of their right to collect it. They must not gossip payloads to arbitrary peers or substitute their own friends for the sender's authorized carriers. If an extension allows another carrier to assist, it must be explicitly permitted by the sender's trust policy; there is no transitive trust default.
5. Without an authorized reachable carrier or recipient, retain the outgoing message on the sender and retry. Show an honest queued/sent-to-carrier/delivered status and distinguish it from read status. Do not silently downgrade to the old public relay pool.
6. Keep current privacy rules for profiles and membership records separate. A hub can optionally be an opt-in keeper of signed membership and other allowed public/discovery records, subject to resource capacity, membership rules and existing retention policies. A full ledger is neither required to relay nor guaranteed by a hub; it may hold a broad verified view, not a master authoritative database. It must not import or aggregate private chats, photo content or private warnings as a consequence of keeping membership records.
7. For groups, membership alone does not grant relay permission for one-to-one messages. Group transport and additional relay authorization must be separately reviewed with #71. A linked device (#76) is not automatically a general-purpose hub.

## Protocol boundary and threat model

This is a wire-behavior change, separate from #156's authenticated per-message key/tag work. Do not implement on top of changing protocol branches until the owners agree on ordering and compatibility. Review current #138/#142/#156 fixes as prerequisites or integrate explicitly. Preserve existing hybrid authenticated public-key encryption (X25519/ML-KEM, Ed25519/ML-DSA) and existing authenticated encryption primitives; do not design a new cipher. Use independently reviewed peer-authorization and opaque mailbox/collection semantics; the exact relay-grant wire format and authentication must be specified and reviewed in a separate implementation design.

At minimum, a destination-bound encrypted message, authenticated intent to store/forward for that authorized user, and proof that a carrier is eligible must be enforced at the send and receive boundaries. Never expose the same mail as an unrestricted record through another existing path (including summaries, reconnect, fallback, re-send, first-contact/key-exchange records containing private payloads, and new group/device flows). Public trust/name/discovery exchange may continue separately. An unknown recipient of an encrypted envelope must not be able to claim another recipient's delivery; maintain replay resistance, exactly-once user-visible delivery and authenticated acknowledgments. Check privacy of routing tags, grant lists, membership, delivery metadata, and direct connection discovery; do not publish the user's relay list merely to implement policy. Use scoped, purpose-specific permissions and independent hub identity. Distribution across geographically distinct peers must not silently bypass authorization.

Trust narrows exposure; it does not make relays inherently safe. A compromised trusted friend/hub can retain any ciphertext it received, withhold deliveries, be offline, or infer metadata. Revocation prevents new legitimate storage offers after it is known, but cannot claw back copied ciphertext or enforce deletion on a malicious/partitioned peer. Retain bounded expiry, acknowledgments, deletion tombstones and retry semantics for honest peers; a hub is best-effort, not a delivery guarantee. Per-message keys derived from one persistent secret do not alone establish forward secrecy; this proposal makes no stronger cryptographic claim and should be reviewed alongside the key-lifecycle design.

Compatibility must fail closed: legacy peers may still exchange allowed discovery records but must not receive protected chat payloads as unrestricted historical relay records. Agree on version negotiation, migration of queued mail, and startup/replay behavior before implementing. Owner has accepted one prelaunch clean reset in the larger release discussion, but avoid relying on reset when safe migration is possible; document whether mixed versions can send directly and show a clear upgrade-required state when not compatible.

## Proposed acceptance tests

Use isolated synthetic peers and actual app UI where possible, not production users or traffic. Pin exact commit/protocol and verify authorized receipt and unauthorized non-receipt through observed records, not just UI indicators.

| Scenario | Required result |
|---|---|
| A and B online, no intermediate relay | B receives encrypted message once; no third-party copy is needed |
| B offline, A's trusted friend C online | C can hold opaque mail; B can collect when it reconnects, and C cannot decrypt |
| Only unrelated D is online | D never receives the protected payload; A retains queued mail, direct delivery later succeeds |
| Friend of friend E or group member not trusted by A | No automatic storage or onward forwarding of A's mail |
| Authorized independent Pi H, both phones offline intermittently | H stores only when explicitly granted; B collects without A online, no duplicate; H has no decryption rights |
| H grant revoked or C unfriended/blocked | No new legitimate offers after revocation known; disclose partition/deletion limitation rather than claim erasure |
| New first-contact, key exchange, resend and old-version relay | No fallback exposure to unknown relays; clear failure/compatibility state |
| Restart of sender, recipient and carrier, receipt loss, expiry and reconnect | Correct bounded retries, no duplicates, honest status; malicious carrier cannot falsely acknowledge delivery |
| Group/desktop link and hub opt-out | No implicit expansion of relay permissions |
| DHT/metadata and adversarial peer tests | Show what outsiders can observe; verify authorization at all relevant paths |

Compare existing unrestricted carrier baseline against friends-only and friends-plus-explicit-hubs in seeded availability simulations: delivery fraction and latency, p50/p95, ciphertext copies, storage/traffic and sensitivity to sparse networks and offline durations. Follow with actual Android emulator workflows and physical-device battery measurements where feasible. Evaluate specific cases with one online friend and zero online friends; do not claim improved delivery or battery usage from design alone.

## Implementation and review sequence

1. Agree on threat model, sender trust policy and authorized delivery/collection semantics; coordinate with #156 and existing relay/group/device work. Independent protocol review before changing shared code.
2. Implement opt-in capability/identity and relay-policy tests for direct, offline, unauthorized, revocation and mixed-version paths. No unrestricted fallback.
3. Add UI for status, trusted hub enrollment, grant visibility and revoke. Preserve existing friend and chat data where protocol migration permits.
4. Test equivalent behavior on both platforms, sparse availability simulations, and exact integration build. Publish only verified results. No paid infrastructure, central server, mandatory third-party account or subscription.

This RFC changes no code, message format, permissions, workflow or runtime yet.
