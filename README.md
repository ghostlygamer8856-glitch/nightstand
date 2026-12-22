# Nightstand

Read and listen to stories in bed: moving covers, recorded and built-in voices, a sleep timer and a black screen.

**Site:** https://ghostlygamer8856-glitch.github.io/nightstand/

- `stories/` the stories. Add a `.txt` here and it gets recorded and put on the site. See [STORY-FORMAT.md](STORY-FORMAT.md).
- `docs/` the website (GitHub Pages serves this folder).
  - `app.js` the app, `scenes.js` the covers, `narrator.js` and `voice/` the built-in voice, `story.js` the file format, `sw.js` offline use.
  - `library.js`, `books/` and `audio/` are made by the recorder. Don't edit them by hand.
- `tools/narrate.py` records stories. `tools/stamp.py` gives the scripts a new version: run it before pushing app changes.

Recordings use [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (Apache 2.0). The built-in voice is Supertonic 2 by Supertone Inc.; see `docs/voice/NOTICE.txt`. All speech is machine generated.
