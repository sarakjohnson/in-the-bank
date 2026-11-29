# Painting bank

The mosaic uses seven paintings from the Art Institute of Chicago's public collection. Each selected work's API record reported `is_public_domain: true` when checked November 29, 2026. Images are provided through the museum's Open Access program and attributed in the app. Source URLs, image URLs, credit lines, verification dates and rights links are retained in `artworks.js` and `artwork-provenance.json`.

| Painting | Artist | Date | Palette families |
| --- | --- | --- | --- |
| [Water Lilies](https://www.artic.edu/artworks/16568) | Claude Monet | 1906 | Soft olive, cornflower |
| [Cliff Walk at Pourville](https://www.artic.edu/artworks/14620) | Claude Monet | 1882 | Soft olive, cornflower |
| [Stacks of Wheat End of Summer](https://www.artic.edu/artworks/64818) | Claude Monet | 1890–91 | Warm blush, soft olive, sea glass |
| [The Bedroom](https://www.artic.edu/artworks/28560) | Vincent van Gogh | 1889 | Soft olive, cornflower |
| [Woman in a Garden](https://www.artic.edu/artworks/153798) | Berthe Morisot | 1882–83 | Warm blush, soft olive |
| [Two Sisters On the Terrace](https://www.artic.edu/artworks/14655) | Pierre-Auguste Renoir | 1881 | Warm blush, soft olive, sea glass |
| [The Basket of Apples](https://www.artic.edu/artworks/111436) | Paul Cezanne | c. 1893 | Warm blush, soft olive |

The selection criterion is color harmony with at least two distinct nonneutral tokens, not exact hex equality. The review converts sampled image pixels and palette colors to CIELAB D65, assigns each pixel to its nearest palette token within ΔE76 ≤18, and requires at least 1% image coverage for each of two tokens. This is a transparent curatorial threshold, not a claim of perceptual identity. A candidate with only one qualifying family was excluded. Record percentages are rounded snapshots; resampling can vary them slightly.

Run `npm run test:artwork` to recheck actual local JPEG pixels and write a report under ignored `test-results/`. This uses the existing Playwright development dependency and a temporary Chromium page, with no external network requests.

Images were downloaded sequentially at the museum's recommended 843px width for offline use, with no recoloring, filters or generated replacements. Mosaic display crops the composition slightly; the chooser shows previews. Total painting payload is approximately 1.8 MB. The app never calls the museum API at runtime.

When adding a painting, verify the current museum record and image reuse status, preserve its attribution/rights URLs, run the pixel check and include the reviewed local asset in `artworks.js`. The build derives its artwork allowlist from that catalog; update the worker's public asset list and cache version, then verify offline selection. Do not use the kit's unlicensed private inspiration image.

References: [Museum API image and copyright guidance](https://api.artic.edu/docs/#images), [Open Access images](https://www.artic.edu/open-access/open-access-images), [CC0 designation](https://creativecommons.org/publicdomain/zero/1.0/).
