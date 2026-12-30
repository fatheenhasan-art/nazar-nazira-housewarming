// Copies public/ to dist/ and fills in the live address, which WhatsApp needs for its link preview.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = host ? `https://${host}` : 'http://localhost:3000';
await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
for (const page of ['dist/index.html', 'dist/reception/index.html', 'dist/sunday/index.html']) {
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replaceAll('__SITE_URL__', site));
}
