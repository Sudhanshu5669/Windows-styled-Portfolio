# Portfolio

My portfolio: five pages, two typefaces, and a drawing on every page made of 16,000 dots. The ones that close a page are as wide as the window and get a lot more, and three of all these are films, with about two million each. Somewhere in the blog there is also a complete Windows 95 desktop.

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
| The stories on "Behind the code…", and the music | `stories` in `src/config/profile.ts`, and `public/music/` |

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

`figure` picks its drawing: `monitor`, `krishna`, `ship`, `banyan`, `cave`, `river`, `vishwaroop` or `abyss`. Take out `draft: true` to publish it. If something is wrong with a file, the build stops and says what.

### Telling a story, and adding music

The page "Behind the code…" is the list `stories` in `profile.ts`. A story has a `title`, and its `text` is a list with one entry for every paragraph. Until it has any, the page says "Coming soon".

For a piece of `music`, put the MP3 in `public/music`, and add its title, who it's by, the year and the name of the file. That's all, and Winamp on the old desktop plays it too. How long it takes, and the dots that show how loud it is, are read from the file while the site is being built (`src/music/mp3.ts`).

### The year on GitHub

The page about me ends with a year on GitHub, for the `githubUsername` in `profile.ts`. There's nothing to do for it, and it needs no key, because it's the calendar that everybody can see on the profile. When somebody visits and it's more than an hour old, it's read again for the next one. If GitHub doesn't answer, the last one stays.

If it stops changing for good, GitHub has probably built its page in another way. Then `src/github/read.ts` has to learn that.

It makes the front page the only one that Vercel puts together again later, and Vercel calls it `/index` while it does that. So whatever has to know which page it's on asks `usePath` in `src/site/path.ts`, and never `usePathname`. Otherwise everything looks right on your computer and for the first hour after a push, and then the front page comes without its drawings.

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

Vishnu's drawing is a film of 35 seconds, and then it starts again. Everybody in it is a sculpture, made in Blender, with light and shadow already worked out and dots all over it. `figures/vishwaroop/story.ts` says what happens when, `cast.ts` and `crowd.ts` who stands where, and `shots.ts` where the camera is. The 16,000 dots that all drawings share are what is behind everybody: the light around him, the stars, a galaxy, a black hole (`sky.ts`). What else there is in his mouth is in `scenes/`, with a file for each. A scene is first seen through a hole in the one before it, or turns that one into a picture on television. Or that one turns into it bit by bit, the way the black hole turns into the earth and the astronaut into somebody who makes music. To add one, write a file like these, and put it in the list in `scenes/index.ts`. The tests check that nothing jumps where two scenes meet or comes out of nowhere, that everybody in the picture is also in the files, and that the arms are as wide as any window.

At the end of the same page there are five who are in no hurry at all: Musashi, Arjun, Achilles, Hanuman and Lancelot. That's a film of 61 seconds, and one of them always turns into the next. The arrow that Arjun shoots through the eye of a fish hits the shield of Achilles, and Hanuman's pendant becomes the moon behind Lancelot's tree. In `figures/warriors/`, `story.ts` says what happens when, each of them has a file in `scenes/`, and `sky.ts` has the sun, the water and the smoke. These people move, so they have bones, up to 32 of them (`film/bones.ts`). Every dot knows which ones it follows. So a scene only has to say where a hand or a foot is, and the rest of the arm or the leg comes along. The tree is full of flowers, but there is only one, 5,153 times, and `petals.ts` lets some more of them fall. The tests watch all of it, 60 times a second: nobody pops up out of nowhere, nothing jumps where two scenes meet, and Hanuman's feet neither slide nor sink into the ground.

At the end of the page about my experience, somebody walks, and everything is against them: a thunderstorm in the mountains, a battlefield, the polar night, the bottom of the sea, a moon without air, a sandstorm, a boulder, hell, and Monday morning. That's a film of 81 seconds in nine worlds, and it's one walk all the way through. Bad weather comes in from the right, and when it has passed, somebody else is somewhere else, in the same step. All that stays is their scarf. In `figures/onward/`, `story.ts` says how many steps each world takes, and each has a file in `worlds/`. `walk.ts` makes them walk, and `scarf.ts` hangs the scarf on whoever has it right now. Their feet know every stone on the way, because the ground was measured in Blender (`steps/`). The rain, the snow, the shells and the fire aren't sculptures. A world only says what falls, flies or bursts, and the graphics card works out where every drop is from the time alone (`weather.ts`). The tests check that no foot slides or sinks in, that the lightning never flashes more than three times a second, and that they walk on through the same world for as long as the next one hasn't arrived.

At the end of the blog, one monkey gets a word right, another one a whole sentence, and then everybody has a novel. That takes 38 seconds, and then it goes on from there, past other monkeys. `figures/monkeys/texts.ts` has the word, the sentence and the first page of every novel. If yours is missing, write it down there: seven lines of eleven letters, with the title on top. `story.ts` says what happens when. `monkey.ts` and `typewriter.ts` draw one of them, and `crowd.ts` puts it down again and again, with fewer dots the further back it is. After sixteen rows, a monkey is only a dot or two. What each of them does is worked out from its row, its place in there and the time, on the graphics card (`shader.ts`). So there is no list of monkeys anywhere, and no end to them either.

At the end of the projects page it rains symbols, and when that clears, there was a city all along. It has a house for every project in `profile.ts`, in the same order, with the name on the roof. Add a project there, and the street gets longer. Somebody jumps over the first gap, and falls. The second time they make it, and time almost stands still while they do. Then they run on over all the other roofs, and in the end they don't need them anymore. After 40 seconds it's raining again. In `figures/matrix/`, `course.ts` says what they do when, `camera.ts` where we see it from and how fast time goes by, and `city.ts` where the houses are. `runner.ts` has their poses and the way they run, `coat.ts` what the wind does to their coat, and `cat.ts` a cat that does the same thing twice. The symbols don't fall. They stay where they are, and light runs down over them (`shader.ts`). From top to bottom they are a recipe for sushi rice (`symbols.ts`), because the ones in the film are said to come from a cookbook. The tests check that every name fits on its sign, that nobody runs through a roof, and that there is a house wherever the camera looks.

`src/plate/film/` can play any film like that. The drawing says on every frame where the camera is, and which sculpture is where (`shoot`). Every sculpture has a hull that nobody ever sees. It's drawn first, and hides the dots behind it. Then come the dots. The first few of them are spread evenly over all of the sculpture, and so are the first few hundred, so the graphics card only draws as many as it takes for the right shade of grey. If it can't keep up, it gets fewer and larger ones (`pace.ts`). The sculptures are in `public/vishwaroop`, `public/warriors` and `public/onward`, and `reel.ts` says how they are packed. That's 12 megabytes for Vishnu, 14 for the fighters and 17 for the walk, or 7, 9 and 11 on a phone, so it works like a video: while somebody watches, every file is fetched a few seconds before the film needs it, and the slower the connection, the earlier (`queue.ts`). A scene that doesn't get here in time has to wait for the next round. With reduced motion, or for somebody who wants to save data, a third of that has to do, or less.

The Blender scripts aren't in here, because they need a few gigabytes of other things. The people started out as MakeHuman bodies (CC0), and the continents come from Natural Earth (public domain).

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
| Experience, at the very end | One walk through nine worlds, and all of them are against whoever walks there | Pressing and holding, if you're in a hurry |
| Projects | Plato's cave, with the shape of a project in front of the fire | Pointing at a project |
| Projects, at the very end | The Matrix: symbols that rain down, and behind them a city with a house for every project | Pressing and holding, which stops the time, and then moving to the side |
| Blogs | Heraclitus' river | Clicking what floats past |
| Blogs, at the very end | Infinite monkeys at infinite typewriters: first one gets a word right, then a sentence, and then it's your favourite novel | Pressing and holding, if you can't wait |
| Behind the code… | Vishnu, the way Arjun got to see him | Pressing and holding, if you're in a hurry |
| Behind the code…, at the very end | Five fighters who aren't: Musashi, Arjun, Achilles, Hanuman and Lancelot | The same |
| 404 | Nietzsche's abyss | Moving the cursor |
| Margins, while the drawing is out of sight | A few things from my desk, and three agents having a chat | Touching the agents |
| Margins of the projects page | The shapes of all projects | Pointing at a project |
| One of the blog posts | The Ship of Theseus | Switching the theme and watching the sail |

`src/site/scenes.ts` decides which page gets which drawings, and holds the captions. A drawing stands next to the title, unless it's marked `last`: then it closes the page, below the footer and with its caption above it. One that's marked `boxed` has hard edges, so it gets a box of its own inside the column, which it shares with the title by the golden ratio. There is only one canvas, so a page can have several drawings but shows one at a time: the one that's in sight.

A figure's `camera` is for a box of its own, which is what phones and tablets have. `beside` is what changes on a wide screen, where the drawing shares its box with the title. There the canvas lies behind the whole page, so that the dots can go to the margins. They always keep clear of text.

A drawing can also be as wide as the window. All drawings share the same 16,000 dots (12,000 on a phone), and that's not enough for Kaliya, for a whole city or for endless monkeys. So these three have `sides`: up to 48,000 dots of their own for him, 154,000 for the city and 316,000 for the monkeys, sorted from the middle outwards. Only as many as the window has room for are drawn. Each part of Kaliya is laid out as if it were in the middle, and `aside` says how far it's then moved to the left or right. Otherwise the camera would stretch whatever is near the edges, like a wide-angle lens. Next to a title there is no room for the sides, so there they are left out.

The drawing never holds up the text. It loads after the page has settled, and stops when it's out of sight or the tab is hidden. There is more to the films, to the monkeys and to the Matrix than to any other drawing, so their code comes on its own, and the other pages don't wait for it (`fetchFigure` in `figures/index.ts`). While you read, the drawings of the other pages get ready one after the other, except for those that close a page. They're the largest ones, so they wait until you're on that page. With reduced motion it is one still picture (the monitor still goes on when you press it), and without WebGL2 the page simply does without it.

Before a drawing can appear for the first time, the browser has to compile its shaders. On Windows that can take more than a second. Most browsers do it in the background, and the old drawing goes on until the next one is ready. Firefox has no background, and drawing anything meanwhile would make the whole page wait. So there the old drawing stands still for that long, and you can go on reading (`program.ts`). `place` is compiled twice, for this frame and the one before, so if you change it, leave out what the frame before doesn't need (`past` and `ONCE` in `shaders.ts`). A function also gets copied to every place that calls it. So work something out once and use it in several places, instead of calling it in each of them. That took the monkeys from twelve seconds to less than two.

The link previews in `public/og` are pictures of the drawings, 1200 by 630. If you add or change a drawing, make a new one.

## The typefaces

Titles are in Jaini, which is drawn after a Jain manuscript from 1503, and everything else is in Mukta. `src/site/Shell.tsx` loads them. Their sizes are in `src/site/site.css`, and another typeface will need other ones: Jaini looks small for its size and Mukta large. Both can do Hindi too.

## The colours

Greys and one accent, five values for each theme, at the top of `src/site/site.css`. Change them there and the drawings follow. Only the Matrix has an accent of its own, because it has to be green (`accent` in `figures/matrix/index.ts`). The tests check that text stays readable, and that the browser's toolbar colour in `app/layout.tsx` still matches. The icons in `app` and the link previews are pictures, so those have to be made again.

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

It's at `/windows`, and its code is in `src/Components`. Everything that can be opened on it is in `Desktop/windows.ts`, and only comes once the desktop is there. Two things on the site lead there: the window that floats down the river on the blog, and a link in one of the posts. It's kept out of the sitemap, `/llms.txt` and search engines on purpose.

## AI agents

`/llms.txt` is the whole site as plain text, put together from `profile.ts` and the blog. Agents hear about it from a response header, a `<link>` in the head, the first lines of every page and `robots.txt`. Any page also comes back as Markdown when it's asked for with `Accept: text/markdown`, and posts work with `.md` on the end.

## Deploying

It works on Vercel without any settings. Anywhere else, set `NEXT_PUBLIC_SITE_URL` to the site's address before building, so that links in `/llms.txt` and link previews are right.

`.env` stays on your computer. If you turn the wind round, also set `NEXT_PUBLIC_WIND_DIRECTION` on Vercel, and deploy again.
