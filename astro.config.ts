import { defineConfig } from 'astro/config';
import { SITE_URL } from './src/config';
import { villagerMaker } from './tools/villager/index';

/* Vercel names the project's live address in this variable while it builds, so link previews work before SITE_URL is set. */
const onVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({ site: SITE_URL || (onVercel ? `https://${onVercel}` : undefined), integrations: [villagerMaker()] });
