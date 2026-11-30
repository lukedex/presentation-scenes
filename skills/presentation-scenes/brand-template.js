/* Brand kit. Copy to presentations/brand/brand.js, fill in, then in the deck source:
     <script src="../brand/brand.js"></script>          (after deck.js and moves.js)
     Deck.start([...], { title: '...', brand: BRAND });
   Strings starting @inline: are files packed into the built deck by build.py. PATH is relative to the DECK SOURCE file
   (presentations/src/), so files in presentations/brand/ are '../brand/NAME'.
   Leave out anything you don't have; the default theme fills the gaps. */
const BRAND = {
  name: 'Example Ltd',

  // Background: 'dark' (dark rooms, most dramatic) or 'light' (bright rooms, closer to most brand guidelines)
  base: 'light',

  // Colours (hex). accent = main brand colour (highlights, glows); warm = second colour (piles, counters);
  // bar = chart colour. ink/bg/dim are optional overrides for text, background and secondary text.
  accent: '#0e9a86',
  warm: '#e07b00',
  bar: '#2463eb',
  // ink: '#1b2232', bg: '#f4f2ed', dim: '#5f6878',

  // Logo: SVG best, else a PNG with a transparent background. logoDark is the version for dark backgrounds.
  logo: '@inline:../brand/logo.svg',
  // logoDark: '@inline:../brand/logo-white.svg',
  logoPosition: 'top-left',   // 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left' | 'none' (title beats only)
  logoHeight: 34,             // pixels

  // Font: only a font file you are allowed to use (e.g. a Google Font, or one your organisation licenses for this).
  // font: { family: 'Brand Sans', src: '@inline:../brand/BrandSans.woff2' },
  // A variable font (one file, many weights) also takes weight: '200 700' (the range it covers).

  footer: 'Internal',   // "Illustrative numbers only." is added automatically unless Deck.start gets realNumbers: true
};
