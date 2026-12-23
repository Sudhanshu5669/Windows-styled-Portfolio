---
description: A small TV station that runs itself. It writes, narrates, cuts and uploads, and I'm only there to say no.
---

How much of a video channel can run without a person? Quite a lot, it turns out. Auto-Slop looks for a topic, writes a script, reads it out loud, finds pictures, cuts all of it together and puts it online. At least the name is honest about it.

![The worker never makes a video itself. It only knows when it's time, whom to ask, and where the result should go.](diagram:auto-slop)

## Every kind of video looks the same

There are eight kinds, from horror stories to conversations in a chat app. They have almost nothing in common, except for how they look from the outside:

```python
@register
class MySource(Source):
    name = "mysource"

    async def produce(self, cfg, progress) -> ProducedVideo:
        ...

    def on_published(self, produced, results):
        ...
```

The first one makes a video. The second one is called when it's really online. That's where a source crosses the topic off its list, and not a moment earlier. If the upload fails, the topic is still there for the next try.

A source can also say "nothing to do today". That's not an error. Nobody gets an email about it, and nothing is tried again.

## From an idea to a video

![How a narrated video is made. The words come first, and everything else is cut to fit them.](diagram:auto-slop-video)

An LLM writes the script, and a voice reads it. Then comes the step that holds everything together: finding out when exactly each word is spoken. A small model listens to the recording with the script next to it and writes down the times. The captions and the cuts both use those, so a picture changes on the word it belongs to.

In the meantime, another LLM goes through the script and marks where a picture would help, and what should be on it.

The last step is FFmpeg. The first version compressed the video up to four times on the way, and you could see it. Now every piece in between is kept without any loss, and it gets compressed once, at the very end.

## A day at the station

I can choose the times myself, or let the worker decide. Then it rolls dice at midnight: which kinds of videos, and when. There's always some time between two of them, because only one can be made at a time.

![This is how it rolls a day. No kind comes twice before every other one had its turn.](play:day)

There's a neat trick in there. If you roll random times and throw away those that are too close together, you can be at it for a long time. Instead, it takes all the gaps out of the day first, rolls the times in what's left, and puts the gaps back in between. It works the first time, always.

## A bug that said nothing

The first scheduler looked at the clock every few minutes and checked if it was time for a video. If it looked at 11:58 and then at 12:03, it never saw 12:00. The video just didn't happen, and there was no error, because nothing had gone wrong.

Now it asks to be woken up at the right moment. And if a video isn't done when the next one is due, that one waits in line. Up to five can wait. After that something is clearly wrong, and I get an email.

## The part where I say no

An LLM never runs out of chat stories, but not all of them are good. So they end up on a page on my phone first, where I give each one a score from 1 to 10. It takes the best one first, and nothing I gave less than a 7. If I haven't rated any, it doesn't wait for me and picks one itself.

It writes up to three new ones on every run, and stops when 15 are waiting for me. That's the most important limit in the whole thing. It can write faster than I can read.
