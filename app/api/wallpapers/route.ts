import fs from 'node:fs';
import path from 'node:path';

// The wallpapers offered in the desktop's Settings window: every picture in
// public/images/wallpapers. The list is made once, while the site is being built.
export const dynamic = 'force-static';

export const GET = () =>
  Response.json(
    fs
      .readdirSync(path.join(process.cwd(), 'public/images/wallpapers'))
      .filter(file => /\.(jpe?g|png|webp|gif)$/i.test(file))
      .map(file => ({
        name: file.replace(/\.[^/.]+$/, '').replace(/-/g, ' '),
        path: `/images/wallpapers/${file}`,
      })),
  );
