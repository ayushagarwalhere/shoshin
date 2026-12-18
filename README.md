# Shoshin

Free, responsive PDF and image tools hosted as a static site on Vercel. The app has no accounts, database, or file upload service. Processing happens in the visitor's browser.

## Tools

Merge and split PDFs, remove, reorder and rotate pages, compress a PDF to a target size in KB, convert JPG/PNG/WebP/HEIC images to PDF, render PDF pages as PNGs, add typed signature text, flatten marked redactions, resize photos to exact pixels under a KB limit, convert HEIC and other images to JPG, OCR pages in English or Hindi, and compare selectable PDF text.

## Processing and privacy

PDF-Lib handles PDF editing and generation, PDF.js renders pages, Canvas handles image conversion and redaction, and Tesseract.js performs OCR in a Web Worker. PDF and image contents stay in the browser. Processing libraries and OCR language files load from CDNs; the selected documents are not uploaded. The site uses no database or sign-in.

Some tools have limits: compression and redaction rasterize pages; signatures are typed text or an image on one selected page and are not certificate-backed; OCR returns text rather than a searchable PDF; comparison checks extracted text only; HEIC conversion loads heic-to (LGPL-3.0) from a CDN when the browser cannot decode HEIC; password-protected PDFs are not supported. Review output and the target form's requirements before using it.

## Tests

`pip install playwright pymupdf pillow && playwright install chromium`, then `python tests/smoke.py`. It runs the tools in a real browser and checks the downloaded files.

## Hosting and SEO

The GitHub repository is connected to Vercel and pushes to `main` deploy to production. The live canonical host is `https://shoshinpdfeditor.vercel.app/`. Static tool landing pages, `robots.txt`, `sitemap.xml`, canonical URLs, social metadata, semantic headings, internal links, and a custom favicon are included. Submit the sitemap in Google Search Console and Bing Webmaster Tools after verifying site ownership. Rankings depend on many factors and cannot be promised.

