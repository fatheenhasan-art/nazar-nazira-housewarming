// Copies public/ to dist/ and fills in the live address, which WhatsApp needs for its link preview.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = host ? `https://${host}` : 'http://localhost:3000';
await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
const html = await readFile('dist/index.html', 'utf8');
await writeFile('dist/index.html', html.replaceAll('__SITE_URL__', site));
