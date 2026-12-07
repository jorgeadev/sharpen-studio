# Sharpen Studio website

The download page at https://jorgeadev.github.io/sharpen-studio/ — a static [Astro](https://astro.build) site with Tailwind 4, in the same look as the app.

```sh
pnpm site:dev     # from the repo root: http://localhost:4321/sharpen-studio/
pnpm site:build   # writes website/dist
```

- **Download buttons** ask GitHub for the latest release and link the `*-setup.exe` directly. Until a release exists (or if GitHub can't be reached), they open the releases page.
- **Images** in `public/shots` are screenshots of the app; `public/samples` are the model before/after samples from `renderer/public/model-comparison`.
- **Deploys** from `main` with `.github/workflows/website.yml` (GitHub Pages, source "GitHub Actions"). Pull requests that touch `website/` only build it.
