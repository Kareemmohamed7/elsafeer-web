# EL SAFEER Web

Front-end storefront for EL SAFEER (React 18 + webpack 5 + Babel). Data is kept in the browser (demo, no backend).

The toolchain is **pure JavaScript**: no esbuild, no Rollup native binary, no SWC, no node-gyp builds.
That means `npm install` and `npm start` run under Windows Smart App Control.

## Run locally

```bash
npm install
npm start        # http://localhost:5173  (opens your browser)
```

## Build

```bash
npm run build    # production output in dist/
```

## Deploy

Deploys on Vercel as a static site (`vercel.json`: build `npm run build`, output `dist`, all routes rewritten to `index.html`).

Routes: `/` (store), `/products`, `/product/:id`, `/cart`, `/checkout`, `/track`, `/account`, `/admin` (admin panel, no public link by design).

## Logo assets (`public/img/`)

- `logo.svg` - full lockup (arch mark + السفير + EL SAFEER)
- `logo-mark.svg` / `logo-mark-white.svg` - the mark alone (green / white)
- `favicon.svg` - favicon (white mark on green)

Brand green `#0B5D4F` (deep `#073F36`, mid `#0F725F`) is used for the header, hero and CSS variables.
