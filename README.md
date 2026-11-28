# Quantum PDF

Online PDF tools and a visual PDF editor that runs in the browser.

## Features

- **Edit PDF** — select and rewrite text, add content, extract embedded images, place replacements, redact, and download
- **Organize** — merge, split, rotate, reorder/delete pages
- **Optimize** — compress and repair
- **Convert** — PDF ↔ images, Word/Excel/PowerPoint-friendly exports, HTML, Markdown, PDF/A-ready
- **Security & forms** — protect/unlock flows, watermarks, page numbers, crop, signatures, form fields
- **AI helpers** — local summarizer and translation companion pipelines

Files are processed **on-device**. Nothing is uploaded to Quantum PDF servers.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PDF.js for rendering / text & image extraction
- pdf-lib for writing edited PDFs

## Develop

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm start
```

## Deploy

Connected to GitHub and Vercel for continuous production deploys.
