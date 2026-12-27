# The letters of the app, in the weights the films use. Run once. From the packages the app already has.
import os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(here + '/fonts', exist_ok=True)
for name, weights in (('figtree', (500, 600, 700)), ('gabarito', (700, 800))):
    for w in weights:
        f = instantiateVariableFont(TTFont(f'{here}/../../../node_modules/@fontsource-variable/{name}/files/{name}-latin-wght-normal.woff2'), {'wght': w})
        f.flavor = None
        for r in f['name'].names:
            if r.nameID in (1, 4, 6, 16): r.string = f'{name}{w}'
            if r.nameID in (2, 17): r.string = 'Regular'
        f['OS/2'].usWeightClass = 400; f.save(f'{here}/fonts/{name}{w}.ttf')
