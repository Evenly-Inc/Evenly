---
name: clean-up-code
description: Simplifies code in small, proven steps that change nothing for users, one at a time or unattended overnight. Use when asked to deslop, simplify, refactor, tidy up, reduce complexity, or carry out a clean-up plan.
---

# Clean up code, one safe step at a time

A step makes the code simpler and changes nothing that users, stored data or other machines can notice. Small and proven steps can go wrong without harm, which is why this also works while nobody watches.

## Before the first step

1. Read the project rules (`CLAUDE.md`), the map (`docs/architecture.md`) and the clean-up plan, if they are there.
2. Look at the open pull requests. Leave a file alone while another one is changing it, and take a step elsewhere. Check this yourself: a remark that somebody "is working on it" may be out of date. A draft without changes for a day does not hold a file, but tell its author what you moved.
3. Run the tests once on a clean copy. If they fail, find out why first.

## Choose a step

Take the next one from the plan. Without a plan, take something from a file that changes often and that fits in one sentence, such as "profile photos get a file of their own". Begin with parts that few others depend on.

These are not steps: a layer "for later", a new library, new names everywhere, or a style nobody asked for.

## Do it

- Move in one commit and improve in the next, so a reader can see that a move is only a move.
- Give the new part a small door: a few functions, handed what they need, that do not reach back into the old place.
- Keep comments that say *why*. Remove those that repeat the code.
- Leave a one-line stand-in for an old name that tests or others use. Removing it is a later step.
- Leave stored and exchanged data as it is: formats, field names, messages.
- Bring the map up to date in the same pull request.

**A fault on the way** gets a test that shows it and a pull request of its own, before the step. Then finish the step.

## Show that nothing changed

- Run the tests for what you touched while you work, and all of them once before you hand in. Parts that do not depend on each other can run at the same time.
- No test changes, except for where a file is found. A test that needs another change means that something did change.
- A change of layout only: print both versions with the same tool and compare, for JavaScript `npx --no-install esbuild old.js --minify-whitespace` against the new one. Do not just strip the white space: `return` with its value on the next line looks the same then, and returns nothing.
- Where speed or memory counts, measure before and after with the project's own script.
- Read the whole difference as if someone else made it. For each line that went, know why it was there: look in the history. "It looked unnecessary" is not enough.

Undo what you cannot show.

## Hand in

One pull request per step: what moved, what stayed the same, how that was checked, and what it makes easier. Remove your own scratch files and working copies.

## Unattended

The owner has to have asked for this. Then carry on without asking, and report small side effects in the morning instead of stopping for them.

- Start the next step when the last one has landed, or when it touches other files. That way a mistake never gets a second step on top of it.
- Merge when the project rules let you and the automatic checks have passed. Otherwise leave it ready.
- After every step, write in the plan what is done and what comes next. A new session has to be able to go on from there.
- A check fails: find the cause. No cause after a real search: undo the step, write down what you saw, and take another.
- Stop when the plan is done, when no safe step is left, or when the next step needs a decision that changes what users notice.

End with a short report: what landed, what is waiting, what was undone and why, which faults turned up, and what is next.
