# Portfolio

My portfolio: four pages, one typeface, and a drawing on every page made of 16,000 dots. Somewhere in the blog there is also a complete Windows 95 desktop.

Built with Next.js, React, Tailwind CSS and plain WebGL2.

## Running it

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # lint, tests and a production build. Run it before pushing.
```

`npm run dev` also shows blog posts that are marked as drafts.

## Changing what it says

| To change | Edit |
| --- | --- |
| Anything about me: jobs, projects, skills, links | `src/config/profile.ts` |
| The resume | Replace `public/files/resume.pdf` |
| A blog post | `content/blog/` |

Everything reads from `profile.ts`: the pages, the old desktop, `/llms.txt` and what search engines are told. Change it there and it changes everywhere.

### Writing a blog post

Add a file to `content/blog`. Its name becomes the address, so `my-first-post.md` ends up at `/blogs/my-first-post`.

```md
---
title: My first post
date: 2026-12-22
description: One sentence, shown in the list and in link previews.
figure: river
draft: true
---

The post, in Markdown.
```

`figure` picks its drawing: `ship`, `sisyphus`, `cave`, `river` or `abyss`. Take out `draft: true` to publish it. If something is wrong with a file, the build stops and says what.

## The drawings

They live in `src/plate`. Each one is a file in `figures/` with two parts:

- `build` lays out the dots: where each one belongs, and which way its surface faces.
- `glsl` says where a dot should be at any moment.

The graphics card does the rest. `engine.ts` runs it, and `shaders.ts` has the spring that pulls dots into place and the shading. Dots mark the shadows in the light theme and the light in the dark one.

| Page | Drawing | Try |
| --- | --- | --- |
| About | The Ship of Theseus | Switching the theme and watching the sail |
| Experience | Sisyphus | Pressing and holding |
| Projects | Plato's cave | Pointing at a project |
| Blogs | Heraclitus' river | Clicking what floats past |
| 404 | Nietzsche's abyss | Moving the cursor |
| Margins, once you scroll | The five solids | Pointing at a project |

`src/site/scenes.ts` decides which page gets which drawing, and holds the captions.

A figure's `camera` is for a box of its own, which is what phones and tablets have. `beside` is what changes on a wide screen, where the drawing shares its box with the title. There the canvas lies behind the whole page, so that the dots can go to the margins. They always keep clear of text.

The drawing never holds up the text. It loads after the page has settled, and stops when it's out of sight or the tab is hidden. With reduced motion it is one still picture, and without WebGL2 the page simply does without it.

The link previews in `public/og` are pictures of the drawings, 1200 by 630. If you add or change a drawing, make a new one.

## The colours

Greys and one accent, five values for each theme, at the top of `src/site/site.css`. Change them there and the drawings follow. The tests check that text stays readable, and that the browser's toolbar colour in `app/layout.tsx` still matches. The icons in `app` and the link previews are pictures, so those have to be made again.

The accent is the orange of Greek vases. These also work, for light and dark:

| | Light | Dark |
| --- | --- | --- |
| Clay orange (in use) | `#bf4400` | `#ff8b45` |
| Vermilion | `#cc2b14` | `#ff7a66` |
| Cobalt | `#1f53d6` | `#84a7ff` |
| Olive | `#566500` | `#bccb52` |
| Teal | `#00706a` | `#5cc9c3` |
| Marigold | `#8a5a00` | `#f6b73c` |

## The Windows 95 desktop

It's at `/windows`, and its code is in `src/Components`. Two things on the site lead there: the window that floats down the river on the blog, and a link in one of the posts. It's kept out of the sitemap, `/llms.txt` and search engines on purpose.

## AI agents

`/llms.txt` is the whole site as plain text, put together from `profile.ts` and the blog. Agents hear about it from a response header, a `<link>` in the head, the first lines of every page and `robots.txt`. Any page also comes back as Markdown when it's asked for with `Accept: text/markdown`, and posts work with `.md` on the end.

## Deploying

It works on Vercel without any settings. Anywhere else, set `NEXT_PUBLIC_SITE_URL` to the site's address before building, so that links in `/llms.txt` and link previews are right.
