---
title: Saving a note
cover: Saving / a Note
kicker: A small book · edit me
subtitle: What happens between pressing a key and the note being safe
stats:
  - 3 | parts take part
  - 1 | write to the disk
colophon: Saving a note · from the Explainer playground
---

# Following One Note {lede="Press Replay, or change a label on the left."}

Mara types a word and closes the laptop. The word is there the next morning. This chapter follows it.

:::flow animate | The note is on the disk before the page says "saved".
row
box page "Page" "keeps the text" accent
box server "Server" "gives it a number" blue
box disk "Disk" "remembers" muted
arrow page -> server "save"
arrow server -> disk "write"
:::

:::sequence animate | The answer comes last.
actor page "Page"
actor server "Server"
actor disk "Disk"
page -> server: save(note)
server => disk: write
disk --> server: written
server --> page: saved
:::

# When It Goes Wrong

:::steps | The lid closes in the middle
+++ Before the write
The page still has the text. It sends it again when the laptop wakes.
+++ After the write
The disk has the note, and the page never heard so. It asks, and the server says which number was saved last.
:::

:::note | Try it
Add a box to the figure, or a third step.
:::
