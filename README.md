# Shoshin

Single-page, responsive browser-based PDF and image tools with an India-first use case.

Open `index.html` directly in a modern browser. PDF processing uses PDF-Lib and PDF.js from CDN. Files stay on the user's device; there is no upload API, database, or sign-in. The GitHub Actions workflow publishes the static site to GitHub Pages on pushes to `main`.

Implemented in this MVP: merge PDFs, select pages into a new PDF, remove pages, convert images to PDF, render PDF pages to PNG, rasterize PDFs for smaller output, add typed signature text to the first page, resize photos to chosen pixel dimensions, convert browser-readable images to JPG, and extract/compare selectable PDF text.

Secure redaction is deliberately disabled. PDF text extraction does not perform OCR, and text comparison does not compare layout or images. HEIC conversion depends on browser support. PDF compression rasterizes pages and may make text unselectable; output size varies with page content.

## Processing architecture (no accounts or database)

The current implementation is a static, client-side processing engine. PDF-Lib handles PDF editing and generation, PDF.js renders and reads PDFs, and Canvas handles image conversion. GitHub Pages serves only static files; uploaded files are read and processed locally and are never sent to a service. This keeps the current release serverless and avoids storing documents or user records.

The browser downloads PDF libraries from CDN URLs. A production hardening pass should pin and self-host these dependencies, add worker-based processing and memory limits, and add tested HEIC support. Keep secure redaction disabled until the exported document is verified to remove the underlying content rather than visually covering it.

## SEO plan

The prototype includes a descriptive title and description, semantic headings, canonical URL, and social metadata. To compete for search results, deploy on a fast, crawlable domain and add a sitemap, robots.txt, structured data, and separate indexable landing pages for high-intent tasks (such as compress PDF, resize passport photo, and exam form photo size). Each page needs real, useful guidance on accepted dimensions and file limits; validate requirements against the specific issuing authority and keep them current. Search ranking cannot be guaranteed.

