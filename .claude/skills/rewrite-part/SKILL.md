---
name: rewrite-part
description: Write one tangled function or section again, next to the old one, and switch only when both give the same answers. Use when a part is too knotted to clean up in small steps, or is moving to another language.
---

# Write one part again

For a part that small steps cannot untangle. The old one stays until the new one has proven itself.

## First ask

- Would two or three small steps (`safe-step`) do as well? Then do those.
- Is it going to change anyway, because of a decision that is still open? Then wait for that decision.
- Is anybody working on it now? Then not now.

## 1. Write down what it does

Not what it should do: what it does. Read every branch, and the history of the odd ones (`git log -L`). Each strange line is there for a reason, or it is a fault. Find out which.
Result: a list of rules in plain words. For everything that goes in: what comes out, what is stored, what others are told, and in which order. Ask the owner about a rule only if it changes what users notice.

## 2. Pin it down

Make a test that feeds the *old* part a few thousand inputs: real ones, odd ones, damaged ones, in random order, with a fixed seed. Keep its answers. Break the old part on purpose in a few places and see that the test notices. If it does not, the test is not good enough to rewrite against.

## 3. Write the new one beside it

From the list, not by copying. Separate deciding from doing: one piece that looks at the input and says what should happen, one that carries it out. Check everything from outside at the door, once.

## 4. Let them run side by side

The same inputs through both, and compare answers and what is stored. Each difference is one of three:

- a mistake in the new one: fix it;
- a fault in the old one: fix that first, on its own, so users get it and the two agree again;
- a rule missing from the list: add it.

## 5. Switch

One small pull request that switches, and removes the old one. Not both for months. Measure speed and memory before and after if that matters here. What is stored or sent to others has to stay the same, or it is a separate change with its own plan for old versions.

Moving to another language goes the same way. The list, the inputs and the answers are then the specification: keep them as files that both languages can read.
