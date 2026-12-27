---
name: safe-step
description: Clean up code in small steps that change nothing for users, also unattended or overnight. Use when asked to deslop, simplify, tidy up, reduce complexity or work through a clean-up plan.
---

# One safe step

Make the code simpler without changing what it does. One small step, proven, and then the next. This works while nobody is watching because every step can be thrown away.

## Before you start

1. Read the project rules (`CLAUDE.md`), the map (`docs/architecture.md`) and the clean-up plan, if there are any.
2. Look at the open pull requests and who is working on which file. **Never clean up a file somebody else is changing.** Take another step, or stop.
3. All tests pass *before* you change anything. If not, that comes first.

## Choose

The next step of the plan. Without a plan: something in a file that changes often, and that you can explain in one sentence: "profile photos get a file of their own".
Good first steps have few others depending on them. Leave the heart for later.

Not a step: a new layer "for later", a new library, new names all over the place, or a style nobody asked for.

## Do

- Move first, improve after, in separate commits. Then a reader can see that a move is only a move.
- Give the new part a small door: few functions, plain names, and it gets what it needs handed to it. It does not reach back into where it came from.
- Keep comments that say *why*. Remove those that repeat the code.
- Leave old names in place that tests or others use, one line each, and remove them in a later step.
- Do not touch what is stored or sent to others: formats, field names, messages. That is never a clean-up.
- **Found a fault? Stop the step.** Write a test that shows it, fix that in its own pull request, and come back.

## Prove

- The same tests pass, and **no test was changed**, apart from where a file is found.
- Changed only the layout? Compare the code without its white space, before and after: it has to be the same.
- Performance counts here? Measure before and after with the same script.
- Read the whole change once more as if someone else made it. Can you say why each removed line was not needed? "It looked unnecessary" is not a reason: look in the history first.

If you cannot prove it, throw it away.

## Hand in

One pull request per step: what moved, what stayed the same, how that was checked, and what it makes easier.

## Overnight

- At most three steps, and at most two pull requests open at a time. Nobody can read ten in the morning.
- Merge only if the project rules or the owner say you may, and the automatic checks have passed.
- The same check fails twice: stop with that step, write down what you saw, take another.
- End with a few lines for the morning: what is done, what was thrown away and why, what is next, and faults you found.
