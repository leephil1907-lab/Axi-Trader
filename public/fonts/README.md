# Fonts

`AxiSaansVF.woff2` is the brand variable typeface, self-hosted from the design
reference and loaded by `src/app/globals.css` (`@font-face`, weight 100–900).

It is served from this directory rather than Google Fonts so that:

- production builds never depend on `fonts.googleapis.com` being reachable
  (the previous `next/font/google` import failed the build offline), and
- the preload in `src/app/layout.tsx` resolves to the same file the CSS uses.

If the face is ever replaced, keep the filename or update both the
`@font-face` rule and the preload link.
