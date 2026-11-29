# Design asset verification

The generated assets are static concepts. Verification checks the exported files and does not claim working application behavior.

- `assets.json`: expected SVG paths, logical dimensions and titles.
- `render-report.json`: Chromium rendered every SVG at 2×, loaded embedded Plus Jakarta Sans, and checked text bounding boxes against each canvas. Also reports total/revealed mosaic tiles.
- `asset-checks.json`: independent XML parsing, exact CSS/JSON color parity, contrast calculations, SVG/font checks, mosaic counts and PNG chunk/CRC/decompression/dimension checks.
- `SHA256SUMS.txt` at the kit root: file hashes for the final contents, excluding the checksum file itself. ZIP integrity is separately checked after packaging.

All 14 phone mockups and the two component/palette sheets were reviewed as rendered images. Review covered the Today hierarchy, 38/62 Cook Mode panels, narrow drawer, five icon/text/instruction states, inventory quantities, complete/partial mosaic and two progress alternatives. No application source, staged changes or public deployment files were modified for this export.

The contrast check evaluates ink on each light palette surface and white on ink. It is not a full WCAG audit. Font loading and text bounds in Chromium do not prove support in every SVG editor. Interactive behavior, actual touch areas, keyboard focus, assistive technology, large text and physical iPhone/PWA installation still require implementation testing.
