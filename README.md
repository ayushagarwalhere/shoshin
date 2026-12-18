# Shoshin

Single-page, responsive browser-based PDF and image tools with an India-first use case.

Open `index.html` directly in a modern browser. PDF processing uses PDF-Lib and PDF.js from CDN. Files stay on the user's device; there is no upload API, database, or sign-in. The GitHub Actions workflow publishes the static site to GitHub Pages on pushes to `main`.

Implemented in this MVP: merge PDFs, select pages into a new PDF, remove pages, convert images to PDF, render PDF pages to PNG, rasterize PDFs for smaller output, add typed signature text to the first page, resize photos to chosen pixel dimensions, convert browser-readable images to JPG, and extract/compare selectable PDF text.

Secure redaction is deliberately disabled. PDF text extraction does not perform OCR, and text comparison does not compare layout or images. HEIC conversion depends on browser support. PDF compression rasterizes pages and may make text unselectable; output size varies with page content.

## Processing architecture (no accounts or database)

- Keep the frontend static and serve it from GitHub Pages/CDN. Use browser-side processing (PDF-Lib, PDF.js, Canvas/Web Workers, and HEIC conversion WASM where needed) so private files can stay on the user's device.
- For operations that need more memory or robust format support, use a stateless HTTPS processing API backed by short-lived object storage. The browser uploads directly using a signed URL; a job worker processes the file; the browser downloads the result with a short-lived signed URL.
- Give each job a random ID, expire source and output objects quickly (for example, within 60 minutes), and avoid storing file contents or personal metadata in logs. No user table, signup, or durable document store.
- Put file type/size limits, malware scanning, rate limits, timeouts, and automatic cleanup at the API boundary. Add batch processing as a paid tier later through expiring one-time checkout entitlements rather than user accounts.
- Implement and verify sensitive operations such as redaction carefully. A visual overlay is not redaction: the output must permanently remove underlying text, annotations, and image pixels.

## SEO plan

The prototype includes a descriptive title and description, semantic headings, canonical URL, and social metadata. To compete for search results, deploy on a fast, crawlable domain and add a sitemap, robots.txt, structured data, and separate indexable landing pages for high-intent tasks (such as compress PDF, resize passport photo, and exam form photo size). Each page needs real, useful guidance on accepted dimensions and file limits; validate requirements against the specific issuing authority and keep them current. Search ranking cannot be guaranteed.



GitHub Pages uses the Actions deployment source. The published site is available at https://ayushagarwalhere.github.io/shoshin/ after the first successful deployment.
