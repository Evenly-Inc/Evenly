# Promo archive

All videos about Evenly in one place. **None of them is an advert yet:** they stand here to look at, compare and build on. Nothing goes to social media before Aurin says so.

This branch only holds videos and this list. It is never merged, so `main` stays small.

## Golden promos

The best ones, and the ones worth developing further. Aurin and Jeroen pick them.

| Golden | Picked by | Why it works |
| --- | --- | --- |
| ⭐ [Ken jij hem?](https://github.com/Evenly-Inc/Evenly/blob/media/ken-jij-hem/ken-jij-hem.mp4) | Aurin | Shows in half a minute what Evenly is: your friends already know your date |
| ⭐ [Crisisoverleg](https://github.com/Evenly-Inc/Evenly/blob/media/crisisoverleg/crisisoverleg.mp4) | Aurin | A parody of the dating business. A lawyer looks at the name and the logo before it is used as an advert |
| ⭐ [Het spook](het-spook.mp4) | Aurin | Everybody knows ghosting. Hard to do when your date knows your friends |
| ⭐ [De duim](de-duim.mp4) | Aurin | For everybody who is tired of swiping |

Jeroen's picks are still to come (#220).

## All videos

Vertical (1080 x 1920), in Dutch, and they work without sound.

| Video | Length | In one line | Made by | Sources |
| --- | --- | --- | --- | --- |
| [Ken jij hem?](https://github.com/Evenly-Inc/Evenly/blob/media/ken-jij-hem/ken-jij-hem.mp4) | 32 s | "Do you know him??" The third friend does. He just can't cook | Jeroen | #215 |
| [Crisisoverleg](https://github.com/Evenly-Inc/Evenly/blob/media/crisisoverleg/crisisoverleg.mp4) | 40 s | A dating company panics, because two customers found each other | Jeroen | #217 |
| [De vis](de-vis.mp4) | 34 s | Men with fish, a fish with a man, and Daan with no fish. Well, one | Aurin | #218 |
| [De vergadering](de-vergadering.mp4) | 32 s | The same idea as *Crisisoverleg*. Aurin prefers that one, so this one is not developed further | Aurin | #218 |
| [Tante Riet](tante-riet.mp4) | 34 s | "Eats too little" comes back as "sweats too little", so the first date is in a sauna | Aurin | #218 |
| [Het spook](het-spook.mp4) | 39 s | A ghoster keeps running into the friends of his date | Aurin | #218 |
| [De duim](de-duim.mp4) | 37 s | A worn-out swiping thumb hears "You have seen everyone", and is free | Aurin | #218 |

## Adding one

1. Make it small first: under 4 MB is fine for half a minute. `ffmpeg -i in.mp4 -c:v libx264 -preset veryslow -crf 23 -c:a aac -b:a 128k -movflags +faststart out.mp4`
2. Put it on this branch with a line in the table. The sources go to `docs/videos/` on `main`, as a pull request.
3. A new version replaces the old one. Git keeps the old one, but every version stays in the size of the repository, so only add what is worth keeping.

What has to be right in every video is in #46: only claim what is true, nobody real, no brands, and no music from others.
