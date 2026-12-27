# Toss a Coin · Drumheller Wishes

Make a wish and leave your mark at the University of Washington's Drumheller Fountain. Scan the code on the fountain's placard, write a wish, sign a digital coin, and swipe up to toss it into the water. Then read the wishes other people have left there.

**Live site:** https://surabhirajbhandari.github.io/toss-a-coin/
**Printable placard:** https://surabhirajbhandari.github.io/toss-a-coin/placard.html

This is the high-fidelity prototype of *Drumheller Wishes*, a project for HCDE 518 (User-Centered Design) at UW by Team Monumental: Candice, Johnny, Riya and Surabhi. Our design question was how UW community members could build a shared, evolving creation, leaving a footprint on campus without damaging the physical space.

## What you can do

- **Write a wish and engrave your coin on one screen.** Draw or sign with your finger, add typed text, and watch it being engraved into the metal. Pick from 4 metals behind the "Coin colors" button. Undo any time.
- **Toss it into the real fountain.** The camera turns on only for the toss, after a screen that explains why. Drag the ring onto the water, then swipe up. Nothing is recorded. You can also toss into the drawn fountain without the camera.
- **See it land.** You get a coin number, the date, and a picture of your coin and wish to save or share.
- **Read everyone's wishes.** Each coin sits in an envelope, with "Your coins" and "All coins" tabs. Flip any coin, and tap "I wish this too".
- **Visit other wish spots.** A campus map shows Drumheller Fountain (open now) and two coming spots: The Quad and Suzzallo Library.

## How the usability findings shaped this version

| Finding from our lo-fi test | What changed |
| --- | --- |
| The placard didn't say why to scan, and some people didn't trust the QR code | The placard leads with "Make a wish and leave your mark", names UW and Drumheller, and keeps the QR code large |
| People didn't see how the coin and the wish connect, and the wish came last | Wish and coin are on one page: "Write down your wish and engrave it with love" |
| People wanted more ways to personalise the coin | Bigger plain coin, engraved signature, coin colours, typed text, undo |
| The camera permission prompt came as a surprise | A camera screen explains what happens first, and there's always a no-camera option |
| It wasn't clear the toss had worked | A clear "Your wish is in the fountain" screen with the coin number and save and share options |

## How the design works

Drumheller at dusk where you meet the fountain, and plain pages everywhere else: white while you make your coin, dark green while you read. Titles are in 42dot Sans, sentences and wishes in Alan Sans. Cursive (Kapakana) appears only as the name engraved on a coin.

- **Scenery only where it matters.** The fountain shows on the first screen, the toss and the landing. Every other screen is flat white or green, so the coin is the only decoration.
- **Engraved, not inked.** Marks are drawn as grooves with a shaded wall and a lit edge. The coins look like old struck metal (worn rim, beading, tarnish, fine scratches), with a plain middle to leave room for them. Coins saved earlier are shown the same way.
- **Envelopes.** Linen, starry and lace, cut from photos Surabhi chose (`assets/env-*.webp`). Each has a back and a pocket layer, so the coin sits inside. A coin keeps the same envelope each visit.
- **Paper for words.** You write on a taped, torn scrapbook page and read on pale paper so the text is easy to read outdoors. One quiet, warm colour marks the main action.
- **Water that answers.** Move a cursor or finger over the water, on the home and toss screens or underwater after a toss, and ripples follow it.
- **Motion you can stop.** A pause button on the landing screen stops the water. With reduced motion turned on, the fountain is a still picture, ripples are off and screens change instantly.
- **Changing assets.** Bump `?v=` in `index.html`, `placard.html` and the `V` constant in `app.js` whenever a file changes.
- **Few words.** Each screen has one title, one main action, and no more than a line or two of explanation.

## Notes on this prototype

- Coins you toss are saved in your browser (localStorage), so they stay on your phone and aren't shared with other visitors yet. Coins marked **Example** are samples.
- Only Drumheller Fountain is live. The Quad and Suzzallo Library are shown as coming soon.
- The camera needs HTTPS, which GitHub Pages provides. On a laptop, the site shows the drawn fountain.

## Run it locally

No build step. From this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. To try the camera, use a phone on the live site.

## Files

- `index.html`, `style.css` and `app.js`: the app
- `fountain.js`: the moving water, drawn on a canvas. It also draws the still fountain on the placard and in saved pictures
- `placard.html`: printable sign with the QR code
- `assets/`: fountain scene and QR code (SVG), coin faces, envelopes and paper (WebP)
