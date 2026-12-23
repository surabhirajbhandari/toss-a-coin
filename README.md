# Toss a Coin · Drumheller Wishes

Make a wish and leave your mark at the University of Washington's Drumheller Fountain. Scan the code on the fountain's placard, write a wish, sign a digital coin, and swipe up to toss it into the water. Then read the wishes other people have left there.

**Live site:** https://surabhirajbhandari.github.io/toss-a-coin/
**Printable placard:** https://surabhirajbhandari.github.io/toss-a-coin/placard.html

This is the high-fidelity prototype of *Drumheller Wishes*, a project for HCDE 518 (User-Centered Design) at UW by Team Monumental: Candice, Johnny, Riya and Surabhi. Our design question was how UW community members could build a shared, evolving creation, leaving a footprint on campus without damaging the physical space.

## What you can do

- **Write a wish and sign your coin on one screen.** Draw or sign with your finger, add typed text, pick from 6 pen colours and 4 coin finishes, and undo.
- **Toss it into the real fountain.** The camera turns on only for the toss, after a screen that explains why. Drag the ring onto the water, then swipe up. Nothing is recorded. You can also toss into the drawn fountain without the camera.
- **See it land.** You get a coin number, the date, and a picture of your coin and wish to save or share.
- **Read everyone's wishes.** Coins rest on the pond floor, each on its own slip, with "Your coins" and "All coins" tabs and theme filters (School, Family, Seattle, Career). Flip any coin, and tap "I wish this too".
- **Visit other wish spots.** A campus map shows Drumheller Fountain (open now) and two coming spots: The Quad and Suzzallo Library.

## How the usability findings shaped this version

| Finding from our lo-fi test | What changed |
| --- | --- |
| The placard didn't say why to scan, and some people didn't trust the QR code | The placard leads with "Make a wish and leave your mark", names UW and Drumheller, and keeps the QR code large |
| People didn't see how the coin and the wish connect, and the wish came last | Wish and coin are on one page: "Make a wish and sign your coin" |
| People wanted more ways to personalise the coin | Bigger coin, pen colours, coin finishes, typed text, undo, smaller fountain mark |
| The camera permission prompt came as a surprise | A camera screen explains what happens first, and there's always a no-camera option |
| It wasn't clear the toss had worked | A clear "Your wish is in the fountain" screen with the coin number and save and share options |

## How the design works

The look is called *Last Light*: Drumheller at dusk, with the brick halls, the firs and Rainier behind a wide teal pond.

- **One continuous place.** Every screen looks at a different height of the same scene. You start at the skyline, move down to the water to sign your coin, toss it, then sink to the pond floor where the collection rests.
- **Paper for words.** Writing and reading happen on pale paper so the text is easy to read outdoors. One quiet, warm colour marks the main action.
- **Motion you can stop.** The landing screen has a pause button for the water. With reduced motion turned on, the fountain is a still picture and screens change instantly.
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
- `assets/`: fountain scene, coin faces and QR code (SVG)
