# G S Varsha — Portfolio Clone

Full 1:1 clone of the design portfolio at [https://gsvarsha.vercel.app/](https://gsvarsha.vercel.app/).

## Features Included
- **Home Page (`index.html`)**: Complete interactive hero with Three.js procedural animation, custom typography, work spotlight carousel, about section, beyond work gallery, and interactive contact outro.
- **Case Studies (`work/`)**:
  - `work/spatiallite.html` (SpatialLite PropTech case study)
  - `work/spacture-ai.html` (Spacture AI video surveillance & analytics case study)
  - `work/craft.html` (Craft AEC workflow studio case study)
  - `work/flex-academy.html` (Flex Academy education case study)
- **All Assets & Media**:
  - Original fonts (`fonts/PPFragment-GlareRegular.otf`)
  - All high-res WebP screenshots, thumbnails, and photography
  - All embedded MP4 motion clips (`hero.mp4`, `cards.mp4`, `faq.mp4`, `machine.mp4`, etc.)
  - Full resume document (`assets/G-S-Varsha-Resume.pdf`)
  - Tool and software icons
- **Scripts & Styles**:
  - Full bundle scripts (`bundle.js`, `footer.bundle.js`, `rally.js`, `cursor.js`, `loader.js`, `projects.js`, `case.js`)
  - Modular CSS stylesheets for hero, cases, projects, cursor, and responsive layouts.

## Running the Site Locally

You can serve the directory using any static file server:

```bash
# Using npm / npx
npm start
# or
npx serve .

# Or using Python 3
python -m http.server 3000
```

Then open `http://localhost:3000` in your browser.
