# 🎸 Guitar Wood Preview

See how a piece of wood will look on your guitar **before** you cut it.

Photograph a board, pick the section you like, choose how the body is glued up
(one-piece, bookmatch, slip-match, 4-piece), and preview it on a guitar body —
with finish simulation, hardware overlays and side-by-side comparison.

Everything runs **entirely in your browser**. No server, no uploads — photos
never leave your device.

## Features

- **Upload a wood photo** (or start with the built-in demo plank), rotate it,
  and drag a selection box — movable, resizable and rotatable — over the part
  of the grain you want to use.
- **Glue-up layouts**: one-piece, bookmatch (mirrored halves — the classic
  look), slip-match, and 4-piece quarter match, with visible seam lines.
- **Guitar bodies**: Stratocaster, Telecaster and Les Paul outlines — plus a
  **custom shape** mode that extracts the body silhouette from a photo of any
  guitar (flood-fill background removal with an adjustable tolerance).
- **Texture positioning**: zoom / rotate sliders, drag the preview to move the
  grain, scroll to zoom.
- **Finish simulation**: natural, amber, honey, tobacco burst, cherry burst,
  trans red/blue/black, plus a gloss slider.
- **Overlays**: schematic neck, pickguard, hardware and strings, on four
  background colors.
- **Compare & export**: save any number of variants to a side-by-side
  comparison strip, and download the current preview as a PNG.

## Run it locally

No build step — it is plain HTML/CSS/JS:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

(Or just open `index.html` in a browser.)

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick your
   branch and the **/ (root)** folder, and save.
4. The app will be live at `https://<user>.github.io/<repo>/` within a minute.

No build pipeline or Actions workflow is needed.

## Tips for good results

- Shoot the wood straight-on, in even light, and rotate the photo so the grain
  runs the way you want.
- For **bookmatch**, place the dashed line of the selection box where the seam
  (and mirror line) should be.
- For **custom shapes**, use a straight-on photo of the guitar body against a
  plain, contrasting background, and tune the tolerance slider until the green
  silhouette is clean.
