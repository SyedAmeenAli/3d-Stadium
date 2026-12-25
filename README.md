# Gachibowli Stadium in 3D

See the pitch from your seat before you book it. Fly into Gachibowli Stadium, Hyderabad, pick a stand, a block and a seat, then sit down and look around. Day or floodlights, desktop or phone.

**Live: https://3d-stadium-xi.vercel.app**

![The stadium from above](preview/1-stadium.jpg)

| Pick a seat | Floodlights |
| --- | --- |
| ![Seats up close](preview/3-pick-a-seat.jpg) | ![The stadium at night](preview/5-floodlights.jpg) |

| Your ticket | The view from that seat |
| --- | --- |
| ![A ticket next to the chosen seat](preview/4-ticket.jpg) | ![The pitch from row 9](preview/8-view-from-the-seat.jpg) |

This is a concept site. Prices, blocks and tickets are samples, and nothing can be bought.

## Run it

```
npm install
npm run build
npm start
```

Then open http://localhost:4173. After `npm run build` you can also open `site/index.html` straight from disk.

| Command | What it makes |
| --- | --- |
| `npm run build` | `site/app.js`, one self-contained file |
| `npm run build:web` | `dist/`, the version to host: photos are separate cached files, and night photos load only when the floodlights come on |

`vercel.json` already points at `dist/`, so importing this repo on Vercel needs no settings.

## Getting around

- Scroll or pinch to fly in and out, or use the + and − keys
- Drag to look around
- Arrow keys move between seats, Enter picks one, Escape goes back

## How it looks real

The stadium is a Three.js model measured from satellite imagery. Each main camera was rendered, turned into a photo with ChatGPT, lined back up with the model, and projected onto it from the same camera. Every pixel uses the photo that saw it best, and the live 3D fills whatever no photo saw, colour matched to it.

The seat close-up uses one photo for every seat in the stadium. Each seat knows its row and column, so it borrows the photo seat the same number of rows and columns away from the one you picked.

- `src/plates.js` photo projection and motion blur
- `src/geo.js` the stadium outline, blocks and seats
- `src/main.js` camera, picking and the ticket flow
- `tools/` lines photos up with the model and matches the colours. It needs the original renders and photos, which are not in this repo

## Tests

The scripts in `tests/` drive a real Chrome against the built page, for example:

```
bash tests/run.sh 1600 900 e2e
```

Run them one at a time: several 3D pages at once overload an ordinary graphics chip.

## Credits

Photos on the info page: The Siasat Daily, Indian Super League, Azgar Khan (CC BY-SA 2.0, Wikimedia Commons), a Tripadvisor traveller, AIFF. Each photo belongs to its owner. The stadium views, sky, trees and pictures marked AI-generated were made with ChatGPT.

The logo belongs to the Sports Authority of Telangana, which has not endorsed this site.
