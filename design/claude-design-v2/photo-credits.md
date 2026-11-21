# Photographs and images in the Claude Design v2 export

Stand-ins until the owner sends her own salon photographs. Each stock photograph was open on its own page on 2026-11-21 and offered as a free download (Pexels: "Free download"; Unsplash: the green "Download free" button, page title "Free Photo on Unsplash"). Check the licence page of each site before launch: Pexels `https://www.pexels.com/license/`, Unsplash `https://unsplash.com/license`. No photograph here may be presented as a customer, a team member, a result or the salon's own room.

The export gives every upload a hashed file name under `assets/` and the pages refer to those names. The files are kept exactly as exported so the references work. The "Name at build" column is what to call each file when it is copied into the app.

| Exported file (`assets/`) | Size | Name at build | Slot | Source page | Photographer |
| --- | --- | --- | --- | --- | --- |
| `dfe6a8fa8f284f6d6ba93253816d0696.jpg` | 1800x1350 | `hero-leaf-shadow.jpg` | Hero backdrop, sign-in photograph (customer) | https://unsplash.com/photos/a-shadow-of-a-tree-on-a-wall-57kTxx2-Qjs | Monica Valls (Unsplash) |
| `533197114bbbdda0428f5fc4eded3a7d.jpg` | 1200x1800 | `intro-mask.jpg` | Introduction, portrait slot | https://www.pexels.com/photo/relaxing-spa-facial-treatment-session-37229301/ | Dave Garcia (Pexels) |
| `56538097cc1eefdfc4a55b2fa13c3300.jpg` | 1201x1800 | `intro-dropper-sunlight.jpg` | Introduction, square tile | https://www.pexels.com/photo/clear-brown-glass-bottle-with-liquid-8054400/ | Ksenia Chernaya (Pexels) |
| `bc439ea784eedc0c66d9a406922e6699.jpg` | 1202x1800 | `treatment-facial.jpg` | Treatments, large tile | https://www.pexels.com/photo/woman-having-a-facial-massage-10600179/ | Tarapata Anna (Pexels) |
| `235889832d4a3aa7560dbf774bbf442e.jpg` | 1323x1800 | `treatment-lips.jpg` | Treatments, small tile | https://www.pexels.com/photo/close-up-of-soft-and-gentle-lips-in-natural-light-36329113/ | Alexander Mass (Pexels) |
| `c931cad3c2e4a24de11e31891de166f7.jpg` | 1800x1200 | `cta-ferns.jpg` | Closing band backdrop, owner sign in | https://www.pexels.com/photo/close-up-photo-of-leaves-3277497/ | Henrik Verle (Pexels) |
| `9a0fe903e6201b608ad3c489286ef3ab.jpg` and `f2195b9a34550bb1371a45b9a5e3aa6d.jpg` (the same picture uploaded twice) | 1800x1200 | `consultation.jpg` | Consultation and treatment pages | https://www.pexels.com/photo/a-woman-consulting-with-a-cosmetologist-doctor-4586740/ | Anna Shvets (Pexels) |

Not stock photographs:

| Exported file (`assets/`) | Size | What it is |
| --- | --- | --- |
| `ac204dacdb17ece3962b3c952f1ac647.jpg` | 896x1200 | The owner's Vitamin C Serum product photograph (the 3:4 standard). Never colour-graded. |
| `faa7aeeb489e6a378e859e4df00db3ec.jpg` | 512x512 | A square crop of the same photograph, used for the small product thumbnails. |
| `cb57eac4c4dd5fe2f3d94b22da15edce.png` | 366x135 | The owner's logo, dark. Same file as `uploads/logo.png` in the first export. |
| `5646a8b714d755b5ed5ed7f2a9479cb7.png` | 368x138 | The owner's logo, white. Same file as `uploads/logo-white.png` in the first export. |

Notes:

- The old working names `hero-dark.jpg` and `cta-room.jpg` did not describe their pictures: the first is a cream plaster wall with leaf shadows (under a dark overlay in the hero), the second is dark ferns, not a room. Hence the build names above.
- The hero photograph is lit on the left and dark on the right, so any overlay has to be strong behind the headline.
- On Unsplash some results are Unsplash+ (paid, watermarked, button "Download" with a lock). Only the "Free Photo" pages are usable.
- The standalone `Hale Cosmetics v2.html` that Claude Design also exports (12 MB, every image inside it) is not kept in the repository; the project files above are the source.
