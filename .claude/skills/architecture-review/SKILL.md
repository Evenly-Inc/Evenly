---
name: architecture-review
description: Review how a whole codebase is built and turn it into a ranked clean-up plan. Use when asked to review the architecture, find slop, or decide what to clean up first. Changes no code.
---

# Architecture review

Find out what makes the code hard to change or easy to break, prove it, and write a plan in small steps. Change no code.

## 1. Is there a map?

Look for a page that says which part does what (`docs/architecture.md` or the like). Read it and the project rules (`CLAUDE.md`).
No map: write one first, from the code and not from memory. It needs: the parts and what each is and is *not* responsible for, what goes between them, what is stored, and two or three things followed from start to end. Add a small test that fails when a list in it is incomplete, or it is out of date within a day.

## 2. Measure before you judge

- **Where does it hurt?** Which files change most often: `git log --format= --name-only | sort | uniq -c | sort -rn | head -20`. Problems in a file nobody touches can wait.
- **What is big and dense?** Lines, longest line, branches per function, methods per class.
- **Who depends on whom?** For each part: which others it calls, and which data more than one part writes.
- **What do the tests hold on to?** Count how often tests use private names. Those block every move.
- **Real copies.** Run a copy detector. Do not assume there are copies.

## 3. Read all of it, with these questions

1. Does one function do two jobs, so that the second going wrong breaks the first?
2. Where does data from outside come in, and is it checked in one place or everywhere a little?
3. Which list or cache is kept in step by hand? What happens when somebody forgets?
4. What would make this impossible to start again after a crash halfway?
5. If this part were deleted, would the difficulty disappear, or come back in five places? Only the second kind earns its keep.
6. Does the same word mean two things?
7. Which errors are swallowed without a trace?

## 4. Prove what you find

A suspicion is not a finding. For each serious one, write a short script or test that shows it. Fix a real fault in its own pull request, straight away, with that test. Do not hide it in the clean-up.

## 5. Write the plan

In plain words, for someone who does not read code:

- what is good and must stay;
- what is wrong, with proof and numbers, the worst first. Say which part of it is only taste;
- the steps, each small enough for one pull request, in an order in which every step is useful even if the next never comes. For each: what moves, how you know nothing changed, what it unlocks;
- what not to do, and why;
- when: what is worth doing before the next big change, and what can wait until the product stands still.

Agree on the plan before anyone starts on it.
