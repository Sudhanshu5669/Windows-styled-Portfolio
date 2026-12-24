# Portfolio

My portfolio: four pages, two typefaces, and a drawing on every page made of 16,000 dots. The one that closes the front page is as wide as the window, and gets a few more. Somewhere in the blog there is also a complete Windows 95 desktop.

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
| The resume | Replace `public/files/resume.pdf`, with a copy that has no phone number on it |
| A blog post | `content/blog/` |
| How a project works | `content/projects/`, and `src/projects/diagrams.ts` for its diagrams |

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

`figure` picks its drawing: `monitor`, `krishna`, `ship`, `banyan`, `cave`, `river` or `abyss`. Take out `draft: true` to publish it. If something is wrong with a file, the build stops and says what.

### Adding a project

1. Add it to `projects` in `profile.ts`. They are listed in that order, in one group for every company they were built `for`, and one for the rest. The first three are also on the front page.
2. Write its page. "Voicebot Pipeline" is in `content/projects/voicebot-pipeline.md`, and only needs a `description` at the top. Keep that to two lines, so that the drawing doesn't move down.
3. Describe its diagram in `src/projects/diagrams.ts`, under the same name as the file: a list of boxes, a list of lines, and a grid that says what goes where, once for wide screens and once for phones. The small picture in the list is drawn from the same description.
4. If you like, give it a shape that lights up when somebody points at it. That's a file in `src/plate/figures/projects/`, and more about it is [below](#the-drawings). Without one, nothing happens when you point at the project.

To take a project off the site, add `hidden: true` to it in `profile.ts`. Then it's gone from the pages, the old desktop and `/llms.txt`, but nothing is deleted. Take that out again and everything is back.

In the text, a diagram or something to play with stands on a line of its own:

```md
![What it shows, in a sentence.](diagram:voicebot-pipeline)
![What to try.](play:voices)
```

What you can play with is in `src/projects/plays`. Each is a component, with its rules in a file next to it so that the tests can check them. Those rules are the ones of the real project. Where the numbers are made up, the caption says so.

## The drawings

They live in `src/plate`. Each one is a file in `figures/`, or a folder if it's a large one, with two parts:

- `build` lays out the dots: where each one belongs, and which way its surface faces.
- `glsl` says where a dot should be at any moment.

Living things also have a skeleton (`rig.ts`). Every frame the figure says where the joints are, and the graphics card hangs the dots on them. `limb.ts` has the ways to draw on a limb: fill it in, outline it, cover it in scales, or put a line on it. How Krishna dances is in `figures/krishna/dance.ts`, worked out from the beat alone, so the tests can look at any moment of it. The same file says where Kaliya's heads and the loops of his body are. What is loose on him is different: `wind.ts` simulates how cloth, hair and feathers move in the wind, and `figures/krishna/wind.ts` says how hard it blows and how heavy everything is.

The wind blows to the left. To turn it round, put `NEXT_PUBLIC_WIND_DIRECTION=right` in `.env`. Krishna's clothes, his hair and his feather will all fly that way, and so will the leaves of the banyan.

The banyan grows out of `profile.ts`: add a job there and the tree gets another trunk. What began first is the trunk in the middle, and the longer something went on, the thicker its trunk is. So they get thicker by themselves, month after month. What has no period gets a thin one. `trunks` has a few more of those, for things that are only on the tree. A trunk says the name of its entry and how long it took, unless the entry has a `trunk`: then it says just that. The root that hasn't reached the ground yet stands for `status`. For this, periods have to look like `Aug 2023 - May 2027` or `May 2026 - Present`. If one doesn't, the build stops and says so. In `figures/banyan/`, `entries.ts` says what the trunks stand for, and `tree.ts` where everything is at any age, from a seed (0) to today (1).

The monitor plays one short act after another, from a line of code down to the switches it runs on. An act is a file in `figures/monitor/acts/`. It draws a few things on a screen of 180 by 135 dots (`screen.ts` has the pen), and `pose(t)` says where they are `t` seconds after the start. Its place in the list in `acts/index.ts` is its place in the show. What the acts say has to be true: the network really reads the digits, the path really is the shortest, and the tests check it. The name on the casing is in `casing.ts`.

What stands in the margins is in `figures/desk/`, with a file for each thing: three agents, a book, a floppy disk, a neural network and a keyboard. What the agents talk about is at the top of `agents.ts`, how they are built is in `agent.ts`, what gets typed is in `keyboard.ts`, and the label of the disk is in `floppy.ts`. `index.ts` says where everything stands. Here too the tests check that nothing is made up: the network adds its three numbers, and every letter comes from the right key. It takes a wide screen to have margins at all, and blog posts keep theirs empty.

On the projects page, the shapes of the projects stand there instead. They are in `figures/projects/`, made of the same kind of pieces:

| Project | Shape | While you point at it |
| --- | --- | --- |
| Claims Automation | An orchestrator that hands out claims to its virtual machines (`cluster.ts`) | There is more to do, and two more of them join |
| Voicebot Pipeline | Somebody talking to a computer, which talks back (`call.ts`) | They get louder |
| Applier-2 | A pen that fills in one form after another (`form.ts`) | It gets faster, and the longer you point at it the faster it gets |
| devstory | Claude at a blackboard, the same one as on the other pages (`lesson.ts`) | The lesson goes on faster. What it says is at the top of the file, and the tests check that it's true |
| Auto-Slop | The icon of YouTube (`video.ts`) | It glows |

At the top of the page, one of them is held up to the fire in Plato's cave (`figures/cave.ts`). If the menu would cover it because the page has scrolled, it comes down as soon as you point at a project. To cast a shadow, every shape also says what is in the way of the light, in its `shadow`. To add one, write a file like these, and put it in the list in `shapes.ts` and the address of its project in the list in `names.ts`, both in the same place. `SEATS` in `index.ts` says where it stands in the margins. The tests check that it doesn't touch the text or its neighbours, and that there are dots enough.

The graphics card does the rest. `engine.ts` runs it, and `shaders.ts` has the spring that pulls dots into place and the shading. Dots mark the shadows in the light theme and the light in the dark one.

| Page | Drawing | Try |
| --- | --- | --- |
| About | A monitor, and what's under its screen | Pressing it |
| About, at the very end | Krishna dancing on Kaliya, who is as wide as the page | Pressing and holding |
| Experience | A banyan, with a trunk for every entry | Pointing at a trunk or an entry, and pressing and holding |
| Projects | Plato's cave, with the shape of a project in front of the fire | Pointing at a project |
| Blogs | Heraclitus' river | Clicking what floats past |
| 404 | Nietzsche's abyss | Moving the cursor |
| Margins, while the drawing is out of sight | A few things from my desk, and three agents having a chat | Touching the agents |
| Margins of the projects page | The shapes of all projects | Pointing at a project |
| One of the blog posts | The Ship of Theseus | Switching the theme and watching the sail |

`src/site/scenes.ts` decides which page gets which drawings, and holds the captions. A drawing stands next to the title, unless it's marked `last`: then it closes the page, below the footer and with its caption above it. One that's marked `boxed` has hard edges, so it gets a box of its own inside the column, which it shares with the title by the golden ratio. There is only one canvas, so a page can have several drawings but shows one at a time: the one that's in sight.

A figure's `camera` is for a box of its own, which is what phones and tablets have. `beside` is what changes on a wide screen, where the drawing shares its box with the title. There the canvas lies behind the whole page, so that the dots can go to the margins. They always keep clear of text.

A drawing can also be as wide as the window. All drawings share the same 16,000 dots (12,000 on a phone), and Kaliya needs more than that, so his drawing has `sides`: up to 48,000 dots of its own, sorted from the middle outwards. Only as many as the window has room for are drawn. Each part is laid out as if it were in the middle, and `aside` says how far it's then moved to the left or right. Otherwise the camera would stretch whatever is near the edges, like a wide-angle lens. Next to a title there is no room for the sides, so there they are left out.

The drawing never holds up the text. It loads after the page has settled, and stops when it's out of sight or the tab is hidden. With reduced motion it is one still picture (the monitor still goes on when you press it), and without WebGL2 the page simply does without it.

The link previews in `public/og` are pictures of the drawings, 1200 by 630. If you add or change a drawing, make a new one.

## The typefaces

Titles are in Jaini, which is drawn after a Jain manuscript from 1503, and everything else is in Mukta. `src/site/Shell.tsx` loads them. Their sizes are in `src/site/site.css`, and another typeface will need other ones: Jaini looks small for its size and Mukta large. Both can do Hindi too.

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

`.env` stays on your computer. If you turn the wind round, also set `NEXT_PUBLIC_WIND_DIRECTION` on Vercel, and deploy again.
