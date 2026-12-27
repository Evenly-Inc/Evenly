# "Ken jij hem?"

A drawn video of 32 seconds, vertical (1080 x 1920), in Dutch, for #46. It can be followed without sound.

**[Watch the video](https://github.com/Evenly-Inc/Evenly/blob/media/ken-jij-hem/ken-jij-hem.mp4)**. It is on its own branch, so that `main` stays small.

**Not published anywhere yet.** That is for the owner to decide.

## What happens
1. Saturday evening on the sofa. Bzzt: a match with Bas. His card says "Friend of 2 of your friends". Which friends?!
2. She sends a screenshot to three friends: "Do you know him??" The third one does: "Yesss! That's Tim's housemate! Nice guy. He just can't cook."
3. She writes to Bas: "I hear you can't cook?" "True. But I am very good at ordering pizza."
4. Saturday evening, a week later: the same sofa, together, with pizza. The cat steals a slice.
5. "Evenly. Dates your friends already know."

## Good to know
- The friend recognises him, not the app. The app does not say who the shared friends are.
- The app screens are redrawn, with the texts in Dutch. The real app is in English.
- All people are made up and drawn. The tune and the sounds come from `sound.py`, nothing is from others.

## Make it again
Needs Node 22, Chrome, Python with numpy, and Blender 5.1 to put it together. The texts and scenes are in `film.js`. For a Chrome in another place, set `CHROME`.

```
python sound.py
node render.js pictures
blender -b --factory-startup -P assemble.py -- pictures ken-jij-hem.mp4
```
