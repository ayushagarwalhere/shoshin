# Shoshin

Single-page, responsive browser-based PDF and image tools with an India-first use case.

Open `index.html` directly in a modern browser. PDF processing uses PDF-Lib and PDF.js from CDN. Files stay on the user's device; there is no upload API, database, or sign-in. The GitHub Actions workflow publishes the static site to GitHub Pages on pushes to `main`.

Implemented: merge PDFs, select pages into a new PDF, remove pages, convert images to PDF, render PDF pages to PNG, rasterize PDFs for smaller output, add typed signature text to the first page, resize photos, convert browser-readable images to JPG, compare selectable PDF text, OCR rendered PDF pages, and redact marked regions.

Redaction renders every PDF page to pixels and burns marked black boxes into those pixels before creating a new image-only PDF. This removes the original text and vector objects but lowers text quality and makes the result non-searchable; inspect the exported PDF before sharing it. OCR uses Tesseract.js in the browser, downloads language data when first used, and may be slow or inaccurate on low-quality scans. Text comparison does not compare layout or images. HEIC conversion depends on browser support. Compression rasterizes pages and may make text unselectable.

## Processing architecture (no accounts or database)

The current implementation is a static, client-side processing engine. PDF-Lib handles PDF editing and generation, PDF.js renders PDFs, Canvas handles image conversion and irreversible raster redaction, and Tesseract.js performs OCR in a Web Worker. GitHub Pages serves only static files; uploaded files are read and processed locally and are never sent to a service. OCR downloads its engine and language data from a CDN, but document contents remain on the device.

The browser downloads PDF libraries from CDN URLs. A production hardening pass should pin and self-host these dependencies, add worker-based processing and memory limits, and add tested HEIC support. Keep secure redaction disabled until the exported document is verified to remove the underlying content rather than visually covering it.

## SEO plan

The prototype includes a descriptive title and description, semantic headings, canonical URL, and social metadata. To compete for search results, deploy on a fast, crawlable domain and add a sitemap, robots.txt, structured data, and separate indexable landing pages for high-intent tasks (such as compress PDF, resize passport photo, and exam form photo size). Each page needs real, useful guidance on accepted dimensions and file limits; validate requirements against the specific issuing authority and keep them current. Search ranking cannot be guaranteed.

