---
name: review-architecture
description: Reviews how a codebase is built and writes a ranked clean-up plan, with proof for each finding. Changes no code. Use when asked to review the architecture, find slop or technical debt, or decide what to clean up first and when.
---

# Review the architecture

Find what makes the code hard to change or easy to break, prove it, and plan small steps. The review itself changes nothing: a fault or a missing map becomes a change of its own, afterwards or by someone else.

Say in a sentence or two what you will look at before you start, and again when you go from reading to proving to writing.

## 1. Start from the map

Read the project rules (`CLAUDE.md`) and the page that says which part does what (`docs/architecture.md` or the like). Check a few of its claims against the code. If there is no such page, the first step of the plan is to write one, with a test that fails when its lists fall behind the code.

## 2. Measure, then choose what to read

- Which files change most: `git log --format= --name-only | sort | uniq -c | sort -rn | head -20`
- Which are big and dense: lines, longest line, branches per function, methods per class.
- Which parts call each other, and which data more than one part writes.
- How often tests use private names. Those hold every move back.
- Whether code really is copied, with a copy detector.

Read the files that score high from start to end. For the rest the map and a few samples are enough. A mess in a file nobody touches can wait.

## 3. Questions while reading

1. Does one function do two jobs, so that the second going wrong breaks the first?
2. Where does data from outside come in, and is it checked in one place or a little everywhere?
3. Which list or cache is kept in step by hand, and what happens when somebody forgets?
4. After a crash halfway, does it start again?
5. If this part were deleted, would the difficulty disappear, or come back in five places? Only the second kind earns its keep.
6. Does one word mean two things?
7. Which errors disappear without a trace?
8. What happens in everyday use when someone does a thing twice, takes it back, or when the app stops right after it?

Do not only read question 2, try it. Send contents of the wrong shape through everything that comes in from outside, also inside a letter or file that is valid by itself, and then **start the app again**. What was stored before it failed can stop every next start.

## 4. Prove it

Show each serious finding with a short script or test, or call it a suspicion. Say how bad it is with the situation: how often it happens, to whom, and whether there is a way back. Report a fault that hurts users at once, without waiting for the plan. When the project rules let you repair faults, do that in a pull request of its own, after the review of that part.

## 5. Write it down

Two readers, so two layers. First, for someone who does not read code: what is good and must stay, what is wrong and what that does to users or to the work, and what to do when. Then every finding in full, worst first: file and line, how to see it happen, how bad it is, what causes it, and whether it is only taste. Leave no finding out to keep it short.

The plan is a list of steps. Each fits in one pull request and is worth doing even if the next one never comes. For each step: what moves, how to see that nothing changed, what it makes possible, and whether it comes before the next big change or can wait. End with what not to do, and why.

The owner decides on the plan. Nobody starts on it before that.

## An important review

One review misses a lot, whichever way it is done. Before a release or a big change, ask the owner for three fresh sessions: one that reviews with this skill, one that reviews without it, and one that tries to disprove what they found.
