# EL SAFEER Web

Front-end storefront for EL SAFEER (React 18 + Vite + React Router). Data is kept in the browser (demo, no backend).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
```

## Build

```bash
npm run build    # output in dist/
npm run preview
```

## Deploy

Deploys on Vercel as a Vite project. `vercel.json` rewrites all routes to `index.html` for the SPA.

Routes: `/` (store), `/track` (order tracking), `/admin` (admin panel, no public link by design).
