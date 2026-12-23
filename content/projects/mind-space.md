---
description: A diary that reads along. You write about your day, and five numbers come back that say how it sounded.
---

You can pick a smiley every evening and still have no idea how your month was. Mind Space asks for the smiley and for a few sentences. The sentences usually say more.

![What happens to an entry. The app only talks to the server, and the server talks to everything else.](diagram:mind-space)

## Writing something down

You choose one of five moods, from horrible to amazing, and write whatever you want below it. The app sends both to the server as a number from 1 to 5 and a piece of text.

Those two don't have to agree. People say they're fine and then write three paragraphs about why they aren't. That's exactly why there are two of them.

## Five levels instead of one label

A simple sentiment analysis says "positive" or "negative". That isn't much to go on. A day can be exciting and exhausting, and those two shouldn't cancel each other out before you've even seen them.

So the answer has five parts: anxiety, low mood, frustration, contentment and excitement. The app keeps all five next to the entry.

## One number for the day

To put a colour on a day you still need a single number. The app adds up the good ones, takes away the hard ones, and gives each its own weight.

![The weights are the ones in the app. Contentment counts for the most.](play:mood)

Contentment weighs more than excitement. A calm day is a good day, even when nothing happened. On the other side, a low mood weighs more than being anxious or annoyed.

It's a small formula and it isn't medicine. It's meant to make you look back, not to tell you what's wrong with you.

## An answer

After that the app asks the server for feedback, and you get a few personal sentences about what you wrote. They're kept too, on a page of their own with the date and the colour of that day. Scroll through it and you can see how the weeks went.

## On the phone and off it

The app is written in Flutter, so the same code runs on Android and iOS. Entries and feedback are also kept on the phone, in a small database called Hive, so your diary opens right away and doesn't have to wait for the network.

The session is a different matter. Whoever has that can pretend to be you, so it lives in the phone's own secure storage, where passwords are kept.

On the server there's Express in front, Python for reading the text, and PostgreSQL behind Drizzle ORM. It all runs in Docker, so it starts the same way everywhere.
