---
name: rewrite-code
description: Rewrites one tangled function, section or module next to the old one, and switches only when both give the same results. Use when a part is too knotted for small steps, when asked to rewrite a section, or when moving a part to another language.
---

# Rewrite one part

The old part stays in use until the new one has shown that it does the same.

## Is a rewrite the right thing?

- Two or three small steps would do as well: use `clean-up-code`.
- It is going to change anyway through a decision that is still open: wait for that.
- An open pull request is changing it: wait until that has landed.

## 1. Write down what it does

What it does, not what it should do. Read every branch, and the history of the odd ones (`git log -L`). A strange line has a reason or is a fault: find out which.

The result is a list of rules in plain words. For everything that can come in: what comes out, what is stored, what others are told, and in which order. Ask the owner about a rule only when it changes what users notice.

## 2. Pin the old part down

Write a test that feeds it many inputs and keeps what came out: real ones, odd ones and damaged ones, in random order. Fix the seed, the clock and everything else that is random, or the results never match twice. Take as many inputs as run in about a minute.

Then break the old part on purpose, once for every rule on the list. Each break has to make the test fail. A rule whose break goes unnoticed needs more inputs.

## 3. Write the new one beside it

Work from the list. Copying the old lines brings the knot along. Keep deciding and doing apart: one piece looks at the input and says what should happen, another carries it out. Check what comes from outside once, at the door.

Write what the rules ask for, not what makes the test pass.

## 4. Run both

Give both the same inputs, and compare what comes out and what is stored. A difference is one of three:

- a mistake in the new one: repair it;
- a fault in the old one: repair that first, in its own pull request, so users get it and both agree again;
- a rule that was missing from the list: add it, with a break of its own.

When they agree, run once more with a new seed, so with inputs the new one was not written against.

## 5. Switch

One pull request puts the new one in place and removes the old one. Keep the test, now with the results as the truth. Measure speed and memory before and after where they count. Stored and exchanged data stay the same. If they have to change, that is a separate change that says how old versions get along with new ones.

## Another language

The same way. The rules, the inputs and the results are the specification: keep them as files that both languages can read, and compare per part, not at the end.
