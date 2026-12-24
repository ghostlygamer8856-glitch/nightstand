# Story files

A story is one `.txt` file. You can open it in the app with **+**, or put it in the `stories` folder of this repo to have it recorded.

```
title: The Title
hook: One line that makes you press play
blurb: Two or three short sentences with no spoilers.
cover: snow
voice: Heart
pace: 0.95
people: Ana f, Tom m, Pip child
radio: Tom=Michael
order: 3
---

# First Chapter Title

Normal paragraphs with a blank line between them.

***

[radio: Tom] A line that comes over a radio, phone or speaker.

# Second Chapter Title | 10:41 pm

The part after | is the big number shown above the chapter. Leave it off to get 1, 2, 3.
```

Everything above `---` is optional except `title`.

| Line | What it can be |
|---|---|
| cover | deep, snow, city, lake, dawn, space, forest, antlers |
| voice | Heart, Bella, Sarah, Nicole (whispery), Emma (British), Isabella (British), Michael, Fenrir, Puck, George (British), Fable (British), Lewis (British) |
| pace | 0.7 (slow) to 1.3 (fast) |
| audio | `built-in` means don't record it: the app's own narrator reads it live. Leave it out to have it recorded |
| people | who talks, each with f, m or child. Used by the built-in voice when character voices are on |
| radio | which voice reads each person's radio lines |
| season | the season number, for a book that comes in episodes |
| order | a place on the shelf. Leave it off and the newest story goes first |

A line like `=== Episode 2: The Name` starts a new episode inside the same book. The chapters after it belong to that episode, and it gets its own title page.

`[voice: Michael]` on its own line right under a chapter title gives that chapter its own narrator. A chapter called Prologue, Epilogue or Interlude isn't counted as a chapter number.

`[knock]` on its own line plays three knocks.

## What happens when you add one here

1. Upload the file to `stories/` and commit to `main`.
2. The **Record new stories** action reads it with Kokoro and saves the sound to `docs/audio`.
3. The site updates by itself. Editing a file records that story again. Deleting a file takes it off the shelf.
