---
title: Saving a note
kind: onepager
style: brief
cover: Write first, / then say so
kicker: A brief · edit me
subtitle: Why the page waits a moment before it says "saved"
stats:
  - 3 | parts take part
  - 1 | write to the disk
  - 0 | notes lost to a closed lid
colophon: From the Explainer playground. The numbers are made up.
---

# The problem {span="2"}
A page that says "saved" before the disk has the note is guessing. Close the laptop at the wrong moment and the guess was wrong.

# One saved note {.hero}
:::flow
row
box page "Page" "keeps the text" accent
box server "Server" "gives it a number" blue
box disk "Disk" "remembers" muted
arrow page -> server "save"
arrow server -> disk "write"
:::

# What survives
:::findings
1. **The text.** The page keeps it until it hears back.
2. **The order.** Every write has a number.
:::

# What it costs
One round trip before "saved" shows. Nobody has complained yet.
