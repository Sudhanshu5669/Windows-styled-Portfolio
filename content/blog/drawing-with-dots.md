---
title: Drawing with 16,000 dots
date: 2026-12-22
description: How the drawings on this site work, and why there is no 3D library behind them.
figure: cave
---

Every drawing on this site is made of the same dots. There are 16,000 of them on a laptop and 12,000 on a phone. When you go from one page to another they let go of one picture, drift for a moment, and settle into the next. Only four of them need more. Kaliya, the serpent at the end of the front page, is as wide as your window, so he brings up to 48,000 dots of his own. At the end of [my projects](/projects) there is a whole city, and that takes up to 154,000. At the end of [the blog](/blogs) there are infinite monkeys, and it takes up to 316,000 to make them look like it. And one drawing is a film, but I'll get to that.

There is no 3D library involved. It's plain WebGL2 and some shader code, because a portfolio shouldn't make your phone warm.

## Ink and chalk

Engravers have been shading with dots for centuries. You don't need grey to make a shadow, only more ink. Big dots read as dark and small dots read as light.

That's fine on paper. On a blackboard it's backwards, because chalk can only add light. So the dark theme is not the light theme with its colours swapped. Every dot works out its size again:

```glsl
// On paper, mark the shadows.
float ink = mix(1.0, 0.14, pow(light, 0.8));
// On a blackboard, mark the light.
float chalk = mix(0.10, 1.0, light * light);

float size = mix(ink, chalk, dark);
```

## Leaving JavaScript out of it

Each dot is 16 bytes: where it belongs, which way its surface faces, and what it's part of. That gets sent to the graphics card once.

From then on the card does the work. For every frame it figures out where each dot should be, pulls the dot there with a small spring, and writes the answer back into its own memory. This is called transform feedback. JavaScript only sends a few numbers, like the time and where your cursor is. Krishna, Kaliya and the banyan need more than that, so for them it also sends a skeleton: where every joint is. For the monitor on the front page it's a list of everything on the screen. On my laptop that costs less than a third of a millisecond per frame, and drawing the result takes the graphics card a little over one. All those monkeys take it almost four.

## Nobody draws the shadow

On the projects page something is held up to a fire, and its shadow moves across the wall of a cave. It could be a pen that fills in a form, or somebody talking to a computer. I never draw that shadow. Every dot on the wall looks back towards the fire and checks whether anything is in the way. If there is, the dot goes dark.

I think Plato would have had something to say about it.

## The rain doesn't fall

At the end of the same page it's the cave again, only 2,400 years later. It rains green symbols there, but hardly any of them ever move. They hang in a grid, and what runs down is light. Some of the symbols are part of a house, and those just stay lit when the rain is over. That's how you find out that you were looking at a city all along.

The symbols in the film are said to come from a Japanese cookbook. So in mine there is a recipe for sushi rice. It's mirrored, but it's all there.

## A film made of dots

All of these are laid out by code, dot by dot. That stops being fun when Vishnu shows Arjun [who he really is](/behind-the-code), with every face and every arm there is. So in that one, everybody is a sculpture, made in Blender and lit there like on a film set.

What your browser gets is not a video, though. It gets 134 sculptures with two million dots on them. Every dot knows how much light falls on it, and its place in a queue. The darker a place has to be, the more of the queue is let in. So the shading is made of dots all the way down, and it's worked out again for every frame, for paper or for a blackboard.

Each sculpture also has a hull that you never see. It only hides the dots behind it.

The other 16,000 have a part in it too. They are the light behind Vishnu, then the stars, and when you leave they fly on to the next page.

At its busiest, this is four times as much work as any other drawing here. If your graphics card can't keep up, it gets fewer dots, and larger ones.

## Staying out of the way

The words come first. Dots shrink to nothing before they touch a line of text, the way an engraver leaves room for the title.

When you scroll down a page on a wide screen, they leave the picture altogether and go and stand in the margins: as a floppy disk, a book, a keyboard that types by itself, a small neural network that really adds up its numbers, and Claude, ChatGPT and Gemini having a chat.

On the projects page they turn into the projects instead. There is an orchestrator that hands out work to its virtual machines, and Claude teaches at a blackboard. Point at a project, and its shape lights up and gets to work.

They don't do that here, because this is a page for reading.

## Knowing when to stop

The cheapest frame is the one you don't draw. Everything stops when the drawing is out of sight or you switch to another tab. If frames start taking too long, it draws fewer pixels instead of fewer frames. And if you've asked your device for less motion, you get a single still picture and nothing runs at all.

The code is [on GitHub](https://github.com/Sudhanshu5669/Windows-styled-Portfolio), in a folder called `plate`.
