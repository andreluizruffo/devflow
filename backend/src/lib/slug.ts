import { randomBytes } from 'node:crypto';

// Turns "Pixel Studio!" into "pixel-studio-3fa9c1". The random suffix keeps slugs unique
// even when two organizations share a name, without a round trip to the database.
export function slugify(text: string): string {
  const base = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'org'}-${randomBytes(3).toString('hex')}`;
}
