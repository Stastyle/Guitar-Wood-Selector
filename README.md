# 🎸 Guitar Wood Preview

See how a piece of wood will look on **your** guitar — before you cut it.

Extract your guitar's outline from a photo, pick the section of a board you like,
and see it fitted to the body, optionally at **real-world scale** so the grain is
sized exactly as it would appear on the finished instrument.

Everything runs **entirely in your browser**. No server, no uploads — photos
never leave your device.

## How it works

1. **Wood photo** — upload a board (or use the bundled **sample board**) and
   rotate it. Drag a box over the grain you want. In **2-piece** mode you place
   two boxes and arrange them independently.
2. **Real-world scale** — enter your guitar's body width (electric bodies are
   ~330 mm) and the real width of the board in the photo. Tick **Match
   real-world scale** and the grain is sized true-to-life on the body.
3. **Your guitar** — photograph the whole guitar straight-on, neck up, on a
   plain contrasting background. The app removes the background (adjustable
   tolerance) and you drag a **neck line** to where the neck meets the body.
   Only the part **below** the line is re-skinned with wood — the neck above it
   stays exactly as in your photo, so you see the real neck on the new body. A
   neutral **sample body** is included if you just want to experiment.
4. **Arrange** — move (drag on the body), rotate, zoom (scroll) and flip each
   wood piece horizontally or vertically. In 2-piece mode the body is split at a
   draggable centre **seam**; the **Bookmatch** button mirrors piece 1 into
   piece 2 for the classic book-matched look.
5. **Finish** — natural, amber, honey, tobacco/cherry burst, trans red/blue/
   black, plus a gloss slider and background colours.
6. **Compare** — save previews to the comparison strip, then open the **A/B
   viewer**: one preview fills the screen and the saved ones sit below,
   numbered **1–9**. Press the matching number key to flip between them
   instantly — ideal for quick A/B decisions.

## Run it locally

No build step — it is plain HTML/CSS/JS:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

(Or just open `index.html` in a browser.)

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. **Settings → Pages → Build and deployment → Deploy from a branch.**
3. Pick your branch and the **/ (root)** folder, and save.
4. The app goes live at `https://<user>.github.io/<repo>/` within a minute.

No build pipeline or Actions workflow is needed.

## Tips

- Shoot both the wood and the guitar straight-on in even light.
- For a **bookmatch**: pick a nice grain region, press **Bookmatch**, then
  fine-tune the seam and each half's position.
- Real scale needs both measurements to be right — measure your board's width
  in the photo and your guitar's widest point.
