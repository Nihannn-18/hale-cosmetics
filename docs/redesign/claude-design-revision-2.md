# Claude Design revision 2: review fixes and stock photographs

Paste everything below the first `---` line into the same Claude Design chat, with the seven stock photographs attached (the file names are in section B).

---

Thank you for the review notes, and for catching the navigation overflow and the bottle against the edge yourself. On your five open points: leave the hero's lower left as it is for now (I will judge it again once it has a photograph), Visit us as a Tweak is fine, Out of stock goes in the shop grid next round, the plates are tuned when more photographs arrive, and the invented prices stay listed on the Foundations page.

This round has two parts: five fixes, then real photographs in place of the empty photo slots. Update the Design System and the Landing only, then stop for my review again.

## A. Fixes

1. **Radius: measure each component from the screenshots instead of using one number.** My 16 px came from the brief; your measurement of 8 to 9 px is closer. The template screenshots are 2000 px wide, so multiply by 0.72 to get our 1440. By my reading the carousel card is about 10 px and the picture inside it about 8 to 9 px. Measure the mosaic tiles, the call-to-action band and the glass badges separately, use what you measure, and record each value beside the number you measured. The navigation pill, buttons, chips, inputs and tabs stay fully round.
2. **Say "a consultation comes first" at most twice on the landing page.** It appears four times now: the intro tile, the dark tile in Treatments, the closing band's heading and the band's first badge. Keep the intro tile and the band's heading. Rewrite the other two with a different true fact from the brief: that a request is not a booking until we confirm it, or that the customer gets a reference to follow their request. Do not invent claims.
3. **Give the dark tile's "Request a consultation" the pill button with the circular arrow**, as the intro tile has. It is plain text now.
4. **Icon contrast in the glass badges** (check, box, truck): the icons read weaker than 3 to 1 against their circles. Fix it and state the measured ratio.
5. **Take design notes out of the page.** Remove the sentence inside Visit us ("Each line is drawn only when the owner has set it ...") and put it on the notes page. Remove "Replay the splash" from the footer: the real site has no such link, because the splash plays once per session. List both Visit us states (on and off) on the notes page so neither is missed.

## B. Real photographs

Seven stock photographs are attached. They stand in until the owner sends her own salon photographs, so each one must be easy to swap: it sits in a slot whose shape does not depend on the photograph (cover, with a focal point you set per slot).

| File | Slot |
| --- | --- |
| `hero-dark.jpg` | the hero's backdrop |
| `intro-portrait.jpg` | the 3:4 portrait slot in the introduction |
| `intro-serum.jpg` | the small square tile in the introduction |
| `treatment-facial.jpg` | the large tile in Treatments (with the Hale Aesthetic glass caption) |
| `treatment-lips.jpg` | the small photo tile in Treatments |
| `cta-room.jpg` | the closing band's backdrop |
| `consultation.jpg` | not on the landing page: hold it for the consultation request page and the Treatments pages, and show it on the notes page for now |

Rules:

1. **Hero.** Put `hero-dark.jpg` behind the headline under a dark overlay, with the headline at AA contrast measured on the brightest part of the photograph. Keep the bottle. Tell me honestly whether the bottle still reads on the photograph. If it looks pasted on, show the arrangement you recommend instead (for example the photograph on the right half, or the dark gradient hero with the photograph kept for the closing band).
2. **One consistent tone.** The photographs come from different photographers. Give them one subtle shared treatment in CSS, defined as a token: slightly warmer and slightly less saturated, toward the cream and taupe of the owner's product photographs. Nothing heavy. **The owner's product photographs are never graded**: they stay exactly as shot.
3. **People are allowed in these photographs** (this reverses the brief's earlier "no people" rule). Keep them calm and unspecific: never captioned or described as a customer, a team member or a result, and no before and after.
4. Remove the "Photograph, supplied by the owner" label from every slot that now has a photograph. Keep the empty photo slot component for other slots and for the next screens.
5. Glass captions over photographs keep their text at 4.5 to 1 or better against the worst part of the photograph.
6. On the notes page list each photograph with its slot, its focal point and how it crops at 1440, 1024, 768 and 390, so a swap is a file change and nothing else.
7. Do not add or generate any photograph of your own.

## C. Deliver

Update the Design System (tokens for the radius and the photo tone) and the Landing. Then stop, tell me what changed, and list anything you were unsure about.
