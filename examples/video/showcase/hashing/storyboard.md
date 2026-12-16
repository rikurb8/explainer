---
title: Consistent hashing
tts-provider: mistral
tts-voice: gb_jane_neutral
tts-speed: 1.15
pause: 0.3
---

# Modulo

Two hundred keys land in four buckets.

:::narration
Two hundred keys, four cache servers. The classic trick: hash the key, then take it modulo four.
:::

# Grow

A fifth bucket appears.

:::narration hold=0.9
Now add a fifth server.
:::

# Reshuffle

Modulo five remaps most keys.

:::narration hold=0.9
Modulo five sends almost every key somewhere new. Eighty-three percent of the cache is gone.
:::

# Ring

The hash space becomes a ring.

:::narration
Rewind to four servers, and bend the hash space into a ring. Each server sits at many points on it. So do the keys.
:::

# Clockwise

One key walks to its server.

:::narration
A key belongs to the next server clockwise.
:::

# Claim

The new server takes only nearby keys.

:::narration hold=0.6
Add the fifth server again. It only claims the keys just before each of its points.
:::

# Result

Two bars: modulo against the ring.

:::narration hold=2
Same keys, same new server. Eighty-three percent moved with modulo. Twenty-five with the ring.
:::
