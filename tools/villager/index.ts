/* The villager maker, at /villager while `npm run dev` runs. A build never has the page or the saving. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { AstroIntegration } from 'astro';
import { add } from './save';

const PEOPLE = 'src/people.json';
export const villagerMaker = (): AstroIntegration => ({
  name: 'villager-maker',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => { if (command === 'dev') injectRoute({ pattern: '/villager', entrypoint: './tools/villager/page.astro' }); },
    'astro:server:setup': ({ server }) => {
      server.middlewares.use('/villager/save', (request, reply) => {
        const answer = (status: number, body: object) => { reply.statusCode = status; reply.setHeader('content-type', 'application/json'); reply.end(JSON.stringify(body)); };
        // only the maker page itself may save, never another site open in the same browser
        if (request.method !== 'POST' || !request.headers.origin || new URL(request.headers.origin).host !== request.headers.host) { answer(403, { error: 'Only the villager page can save.' }); return; }
        let body = ''; request.on('data', (part) => { body += part; if (body.length > 200_000) request.destroy(); });
        request.on('end', () => {
          try {
            const { id, file, picture } = add(readFileSync(PEOPLE, 'utf8'), JSON.parse(body)), path = `public/art/people/${id}.png`;
            if (existsSync(path)) throw new Error(`${path} already exists, so nothing was written.`);
            writeFileSync(path, picture); writeFileSync(PEOPLE, file); answer(200, { id });
          } catch (error) { answer(400, { error: (error as Error).message }); }
        });
      });
    },
  },
});
