---
description: One file about me, plain pages made from it, and 16,000 dots that arrive last.
---

You're looking at it. There are two halves to this site, and they hardly know about each other. One is text and has to be there right away. The other is a drawing and can take its time.

![The text is finished before you ask for it. The dots come last.](diagram:this-website)

## Written once

Everything about me is in one file, called `profile.ts`: jobs, projects, skills, links. The pages read from it, and so do the search engines and the banyan on the experience page, which grows a new trunk when I get a new job. If something changes, I change it in one place.

Longer texts, like this one, are Markdown files.

All of it is turned into pages once, when the site is built. When you open one, nothing is worked out and no database is asked. You get a file that was already there. It's ordinary HTML, so it works without JavaScript.

## For readers who aren't people

More and more visitors are AI agents, and they don't care for my dots. They get [a plain text version](/llms.txt) of the whole site. And when something asks for one of these pages as Markdown, it gets Markdown from the same address.

## The dots

The drawing is fetched when the browser has nothing better to do. It's one canvas behind the page, with 16,000 dots on a laptop and 12,000 on a phone, and it goes along from page to page. That's why one picture can turn into the next.

![What happens 60 times a second or more. After the first step, the dots never leave the graphics card.](diagram:this-website-dots)

JavaScript is slow at moving 16,000 things, and graphics cards are bored by it. So JavaScript lays out the dots once and hands them over. From then on, every frame only takes a few numbers, like the time and where your cursor is.

## A spring for every dot

A dot doesn't know the picture. It only knows its own place in it, and there's a spring between the two. When the picture changes, the spring goes slack for a moment, so the dots drift. Then it tightens and pulls them in.

![The same spring, with the same numbers, for 700 dots. Switch before they've settled: they just turn around and go somewhere else.](play:spring)

Nothing in there is an animation from A to B. There's only a place to go to. That's what makes it so forgiving: you can change your mind halfway, and it still looks right.

How they get their shadows, and why the dark theme isn't the light one with its colours swapped, is in [a post of its own](/blogs/drawing-with-dots).

## The diagrams

Those on these pages have nothing to do with the dots, they just dress like them. Each is a list of boxes, a list of lines, and a few words in a grid that say what goes where:

```ts
wide: ['profile build pages dots', 'content build agents .'],
narrow: ['profile content', 'build build', 'pages agents', 'dots .'],
```

During the build that becomes a picture, one for wide screens and one for phones. The small ones in the list of projects are drawn from the same words, so the two always match.

## Not in the way

The cheapest frame is the one you don't draw. Everything stops when it's out of sight, or when you switch to another tab. If your device asks for less motion, you get one still picture. If it can't do WebGL2, there's no drawing, and the text takes its place.

A set of tests keeps me honest. They check that the text has enough contrast, that links go somewhere, that the lines in the diagrams don't run through a box, and that the drawings fit between the dotted lines.
