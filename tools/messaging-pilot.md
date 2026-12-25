# Test messaging with two operators

Run from the repository root. The preview creates a private test network and
two peers with separate data directories. With no data directory argument, each
launch starts fresh.

```sh
npm ci
npm run ui
node tools/preview.js 2
```

1. Operator A opens `http://127.0.0.1:4100` in a browser. Operator B opens
   `http://127.0.0.1:4101` in a separate browser session. Each operator uses only
   their own session and keeps it open.
2. A selects **Create your profile** and **I don’t have one, start a new circle**.
   Create a fictional adult profile, choose **No, only friends**, and select a
   town from the list. **Amsterdam, NL** is one example.
3. In **Friends**, A selects **Invite or add** and shares the copied invitation
   privately with B. B selects **Create your profile**, pastes the invitation
   at the first step and creates a different fictional adult profile in the
   same town. A checks that the expected name appears under the invitation
   request and selects **Yes, I know them**.
4. Each operator opens the other’s entry under **Friends**. A sends a newly
   chosen short code as a chat message. B reads it from the chat and replies
   there with the code and a fresh word of their choice. A confirms receipt in
   chat and includes the original code. B checks that the confirmation arrived.
5. Record whether each operator saw the expected incoming message in their
   own chat. Stop the preview with Ctrl+C. Start a fresh preview for the next
   run, since the invitation is single-use.

The invitation is the only information the operators need to exchange before
using chat. Keep it out of issue and pull request comments. This exercise
covers the browser UI and Evenly peers on one computer. Public internet and
native Android and iPhone behavior need separate tests.

## Check that the preview releases replaced peers

Stop any running preview, then run `node test/preview.test.js`. The test joins
two synthetic profiles, moves one twice, erases it and rejoins with a fresh
invitation. It checks that the old DHTs close, the bootstrap network keeps only
its original nodes, the new peers bind to loopback and chats still arrive.
