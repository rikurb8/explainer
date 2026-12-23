# Videos

A narrated video is a storyboard: rendering turns it into speech, one frame per beat, and a 1280×720 MP4 with captions.
The storyboard *is* the screenplay; there is no separate script file. One `# scene` is one shot (one visual change); one
narration paragraph is one beat (one cut). Set `kind: video` in the front matter.

`examples/video/fireship.md` is a 40-second, 12-shot script in the fast style; `examples/video/chilies.md` (in the
repository) is the relaxed 9-second-per-shot version, and `examples/video/explainer.md` a relaxed explainer.

## The script

Write the script before the visuals, in this order:

1. Hook: the one sentence that says what changes for the viewer. One shot, under 12 words.
2. Beats: one line per shot, 4–12 words, one idea each. A line that needs a comma usually needs two shots.
3. Visuals: only for shots where a diagram, code sample or number carries the point. Everything else is a
   `:::flash` word card (two or three short lines, screen-filling type).
4. Last shot: what the viewer does with it. No call to action beyond that.

Pace over everything: 12 shots/min is the floor for a fast video, 20+ reads as brisk. Set `pause: 0.1` and
`tts-rate: 175` in the front matter, and `visual: 1.2` to fill the frame.

## The pace report

Every build of a storyboard reports its shots, beats, words, estimated length and rhythm, with warnings. It is the only
cheap feedback: a render synthesizes every beat and encodes every clip. Settle the storyboard with it, then render. Do
not trust its length beyond about a fifth of itself; only the render knows.

Rhythm is not the same as pace: a video whose shots are all the same length has no rhythm however fast it cuts.
Write in runs, then break them — short lines for a burst, then `:::narration hold=1.4` on the one line that is the
punchline so the shot sits in silence. The report prints the shot lengths as a bar with mean, standard deviation and
cv; aim for cv 0.4–0.6 and at least one shot twice the mean. Motion does the rest on its own: cards cut hard, code
holds still, slides snap in.

## The voice

Speech is Voxtral by default and needs `MISTRAL_API_KEY`: narration text goes to Mistral's API, so keep private
material out of it, or set `tts-provider: say`, the offline macOS voice, also used automatically when the key is
missing on a Mac. Voxtral reads about 40% slower; `tts-speed: 1.4` restores the `say` pace. Review every claim, the
pronunciation and the visual fit: rendering writes nothing, it only assembles.
