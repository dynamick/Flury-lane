# Flurry Lane

Cozy 3D isometric snow-plowing game built with **Three.js**, **React**, **TypeScript**, and procedural **Web Audio API** synth sound effects.

## Pubblicare il minisito su GitHub Pages

Il progetto include già sia il minisito pronto in `/docs` sia il workflow automatico in `.github/workflows/pages.yml` che pubblica:

- `/` — Il minisito descrittivo di Flurry Lane (con immagini dal gioco, soundboard synth interattiva, texture procedurali live ed esploratore del Garage)
- `/play/` — Il gioco 3D giocabile direttamente nel browser

### Opzione A (Consigliata — Minisito + Gioco su `/play/`)
1. Carica questo progetto in un repository GitHub sul branch `main`.
2. Su GitHub apri **Settings → Pages → Build and deployment → Source** e seleziona **GitHub Actions**.
3. Al primo push su `main` (o avviando manualmente il workflow **Deploy Flurry Lane to GitHub Pages** nella tab **Actions**), il sito verrà pubblicato automaticamente.

### Opzione B (Solo minisito statico senza build)
1. Su GitHub apri **Settings → Pages → Source** → **Deploy from a branch**.
2. Seleziona branch **`main`** e cartella **`/docs`**, quindi clicca **Save**.
