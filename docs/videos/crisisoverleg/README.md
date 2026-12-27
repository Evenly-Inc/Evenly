# "Crisisoverleg" (crisis meeting)

A drawn video of just under 40 seconds, vertical (1080 x 1920), in Dutch, for #46. It can be followed without sound.

**[Watch the video](https://github.com/Evenly-Inc/Evenly/blob/media/crisisoverleg/crisisoverleg.mp4)**. It is on its own branch, so that `main` stays small.

**Not published anywhere yet.** That is for the owner to decide.

## What happens
1. A crisis meeting at the dating company hinder. "We have lost two customers." "Didn't they feel like it any more?" "Worse. They found each other." On the screen: the couple of [the first video](../ken-jij-hem/README.md), with pizza and cat.
2. "How?! Never again!" The ideas: show more adverts, charge money for an answer, only show men with a fish. Every time: "We already do."
3. "Then how did they find each other?!" The intern, cheerfully, phone in hand: "Through their friends. In Evenly." Silence. "And how do you know that?"
4. The intern is outside in the rain with a box. Bzzt: a match. "Friend of 3 of your friends."
5. "Evenly. No company. No adverts. But friends of friends."

## Look at this before it is used as an advert
- hinder is made up. Its logo, a burnt match, is drawn by us, and no real app is named or shown. But the name can make people think of an existing dating app, and it is a joke about competitors. **Have a lawyer look at the name and the logo first.** Another name is easy to put in.
- The practices in the meeting are jokes about a made-up company, not claims about a real one.
- "No company, no adverts" is what the README of Evenly says today. If that changes, the ending has to change too.

## Good to know
- The match on the screen is redrawn, with the text in Dutch. The real app is in English.
- All people are made up and drawn. The tune and the sounds come from `sound.py`, nothing is from others.

## Make it again
Needs the same as the first video. The texts and scenes are in `crisis.js`. The letters of the logo are Georgia, from the computer that draws it.

```
python sound.py
PAGE=../crisisoverleg/crisis.html node ../ken-jij-hem/render.js pictures
SOUND=../crisisoverleg/sound.wav blender -b --factory-startup -P ../ken-jij-hem/assemble.py -- pictures crisisoverleg.mp4
```
