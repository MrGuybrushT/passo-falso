import { defineConfig } from 'vite';

// Percorsi relativi: la build funziona da qualunque cartella. Le licenze delle librerie incluse vanno distribuite con lei.
export default defineConfig({ base: './', build: { license: { fileName: 'licenze.md' }, chunkSizeWarningLimit: 900 } });
