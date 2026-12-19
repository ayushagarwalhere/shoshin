# Shoshin

Free, responsive PDF and image tools hosted as a static site on Vercel. The app has no accounts, database, or file upload service. Processing happens in the visitor's browser.

## Tools

**Form Pack** checks every file for an exam or ID form, fixes what it can and downloads one named ZIP. **Scan to PDF** turns phone photos into straight, clean A4 pages. The photo tool has presets for SSC, UPSC, NEET, JEE, IBPS, PAN and passport files.

Fill PDF form fields or type anywhere on a page, unlock PDFs with a known password, merge and split PDFs, remove, reorder and rotate pages, compress a PDF to a target size in KB, convert JPG/PNG/WebP/HEIC images to PDF, render PDF pages as PNGs, add typed signature text, flatten marked redactions, resize photos to exact pixels under a KB limit, convert HEIC and other images to JPG, OCR pages in English or Hindi, and compare selectable PDF text.

## Processing and privacy

PDF-Lib handles PDF editing and generation, PDF.js renders pages, Canvas handles image conversion and redaction, and Tesseract.js performs OCR in a Web Worker. PDF and image contents stay in the browser. Processing libraries and OCR language files are served from `vendor/`, so no outside server is contacted. A service worker (`sw.js`) keeps the tools working offline after the first visit; OCR works offline after it has been used once in that language. The site uses no database or sign-in.

Some tools have limits: compression and redaction rasterize pages; signatures are typed text or an image on one selected page and are not certificate-backed; OCR returns text rather than a searchable PDF; comparison checks extracted text only; HEIC conversion uses heic-to (LGPL-3.0) when the browser cannot decode HEIC; password-protected PDFs must go through Unlock PDF first, which needs the password. Review output and the target form's requirements before using it.

## Form rules

Upload limits live in `forms.js`, read from the official notices linked there. When a new notice is published, read it, then update the numbers, `source` and `checked` date together. Do not copy limits from other websites: they often disagree.

## Tests

`pip install playwright pymupdf pillow && playwright install chromium`, then `python tests/smoke.py`. It runs the tools in a real browser and checks the downloaded files.

## Hosting and SEO

The GitHub repository is connected to Vercel and pushes to `main` deploy to production. The live canonical host is `https://shoshinpdfeditor.vercel.app/`. Static tool landing pages, `robots.txt`, `sitemap.xml`, canonical URLs, social metadata, semantic headings, internal links, and a custom favicon are included. Submit the sitemap in Google Search Console and Bing Webmaster Tools after verifying site ownership. Rankings depend on many factors and cannot be promised.

