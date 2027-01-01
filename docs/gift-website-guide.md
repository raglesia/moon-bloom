# Build a website gift

Use only fictional material on this branch. Hosted gifts run in local preview. Existing approved HTTPS links remain available on the deployed app.

## Give Codex this prompt

> Create an original responsive interactive static gift about [occasion] for [fictional recipient]. Use my approved assets only. Include a meaningful interaction, keyboard controls, accessible contrast, touch targets and reduced motion. Build for a sandbox with scripts only and an opaque origin. Use relative assets throughout, local fonts and classic bundled JS. Avoid root paths, network services, analytics, forms, credentials, storage, workers, frames, popups, downloads and permissions. Embed required data. Include a root index.html. Export only the finished site in a ZIP under 20 MiB compressed and 80 MiB expanded, 500 files maximum, each under 10 MiB, depth at most 12 and expansion ratio under 50. Exclude SVG, source maps, manifests for installation, package files and secrets. Test at 320 and 1440 pixels with external connections blocked. Deliver the ZIP, source and a list of tested interactions. Do not publish or send it.

## Prepare the build

Use this layout inside the archive.

```
index.html
assets/garden.css
assets/garden.js
assets/images/sky.webp
chapter/letter.html
```

Use ./assets/garden.js from index.html, ../assets/garden.css from chapter/letter.html and url(./images/sky.webp) from assets/garden.css. Link explicit HTML files. Use hash routing for single-page apps.

- Plain sites need no build. For your own trusted Vite or React project run `npm ci` then `npm run build -- --base=./` with Vite. Package dist. Prefer a single classic bundle if module imports fail.
- For static generators run their export command. For Next.js use output export and unoptimized images, then `npm run build`. Inspect out for /_next paths, runtime API calls, generated text files and server features. Many exports require changes. Rebuild with relative references. Never include .next or node_modules.
- Supported extensions include html, css, js, mjs, json, png, jpg, jpeg, webp, gif, ico, woff, woff2, mp3, ogg, mp4 and webm. Use short media with user-initiated playback. Browser codecs vary. SVG is excluded. Convert artwork to approved raster formats before packaging.
- In PowerShell use `Compress-Archive -Path .\dist\* -DestinationPath .\garden.zip`. Check the archive opens directly to index.html. One wrapper directory is accepted. Exclude hidden files and OS metadata.

## Upload and schedule

1. Install Node and Python 3.14 on PATH. From the repository run `npm ci` and `npm run preview`. Open http://127.0.0.1:3188/login and choose Explore fictional preview.
2. Choose Create Gift. Enter a title and message. Continue to Upload Website. Browse or drop fixtures/a-little-garden.zip or your synthetic ZIP.
3. Review counts, size and warnings. Choose Preview website. Test the stars, letter, restart and device sizes. Close preview using the toolbar.
4. Continue through wrapping and delivery. Choose Save as Draft, Schedule for Later with a future time and visibility, or Send Immediately. Review the gift and preview the reveal before confirming. Local delivery stays fictional.
5. To replace, edit the gift and upload another build. Preview first. Select Use version to restore a retained copy. Save and confirm a delivered change. Delete inactive copies to free space. Settings shows storage. Restarting preview clears the in-memory websites.

## Troubleshooting

Missing entry means the wrong folder was zipped. Remove extra nesting. Reduce oversized assets and split large projects. Bundle external fonts, inline required JSON and remove service workers. Storage and network diagnostics are heuristic. A clean report cannot guarantee compatibility. If a frame expires, restart it. If loading fails check Python, free loopback port 3195 and wildcard *.localhost resolution. Never enter passwords in a gift.
