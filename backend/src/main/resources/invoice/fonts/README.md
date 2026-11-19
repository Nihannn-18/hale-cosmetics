# Invoice fonts

The fonts the branded invoice PDF embeds, so it looks the same on every machine (the website uses the same two families).

| File | Family and weight |
| --- | --- |
| `CormorantGaramond-Light.ttf`, `CormorantGaramond-Regular.ttf` | Cormorant Garamond 300 and 400 (headings) |
| `Jost-Regular.ttf`, `Jost-Medium.ttf` | Jost 400 and 500 (text) |
| `IBMPlexMono-Regular.ttf` | IBM Plex Mono 400 (invoice, order and booking numbers; the design asks for a monospace face) |

They are the static TrueType files Google Fonts serves for these weights (Latin characters only), downloaded on 2026-11-19. All
three families are under the SIL Open Font License 1.1: the licence texts are in `OFL-CormorantGaramond.txt`, `OFL-Jost.txt` and
`OFL-IBMPlexMono.txt`, and must stay with the fonts. A customer name in Sinhala or Tamil is not in these fonts and prints as empty boxes until an owner chooses a font
that has those letters.
