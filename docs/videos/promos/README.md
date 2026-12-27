# Five promos

Five drawn films for #46, vertical (1080 x 1920), in Dutch, 32 to 39 seconds. They can be followed without sound.

**Watch them:** in the [promo archive](https://github.com/Evenly-Inc/Evenly/tree/media/promos). They are on their own branch, so that `main` stays small. **Not used as an advert anywhere.** That is for the owner to decide.

| Film | What happens | Last line |
| --- | --- | --- |
| `vis` | Nina swipes past a man with a fish, a man with a bigger fish, and a cod that holds a man. Daan has none. Well, one | Dates die je vrienden al kennen. Zelfs de vis. |
| `vergadering` | A dating company panics: two people found each other. Meanwhile those two share chips | Niemand wordt rijk van jouw dates. |
| `riet` | Lotte asks around about Sem. "Eet te weinig" comes back as "zweet te weinig", so they meet in a sauna | Vrienden van vrienden. En tante Riet. |
| `spook` | Thijs ghosts everybody, until his date turns out to know all his friends | Dates met mensen die je nog eens tegenkomt. |
| `duim` | A worn-out swiping thumb hears "Je hebt iedereen gezien", and is free | Soms heb je iedereen gezien. Heerlijk. |

## Good to know
- Everybody is made up and drawn. The music, voices and sounds come from `sound.py`, nothing is from others.
- The app screens are redrawn and simplified, with the texts in Dutch. The real app is in English.
- No other app is named or shown. "Een andere app" stays "een andere app".

## Make one again
Needs Node 22, ffmpeg, and Python with numpy, fonttools and brotli. In the root of the repository: `npm ci && npm install --no-save @napi-rs/canvas`. Then here:

    ./make.sh spook                 # one film, with sound
    node still.js spook 3 1 9 32.6  # three columns, with the pictures at 1, 9 and 32.6 seconds

`kit.js` draws the people, the speech bubbles, the cards and the chats. Each film is a list of scenes with a start, an end and a drawing.
