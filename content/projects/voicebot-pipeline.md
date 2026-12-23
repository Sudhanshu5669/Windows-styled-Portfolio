---
description: Three models take turns on every sentence of a phone call. This lets you swap any of them.
---

A voicebot sounds like one thing, but there are three models behind it. One turns speech into text, one works out what to say, and one says it out loud. At Bajaj Finserv Health I built a pipeline that doesn't care which three. There are more than 250 combinations, and finding better ones cut the cost of the voicebot by 60%.

The code belongs to the company, so this page explains the idea and leaves out the details.

![Once around for everything the caller says. All of it has to happen in the pause before an answer.](diagram:voicebot-pipeline)

## Why it shouldn't care

A new model comes out every few weeks. Some are faster, some are cheaper, and some are just better at understanding a bad phone line. If your code is written for one of them, trying another is a project. If it isn't, it's a setting.

Every vendor wants its audio in another format and gives its answers in another shape. So each step gets one fixed form: audio goes in, text comes out. Whatever is special about a model is hidden behind that, and the rest of the pipeline never finds out.

Now it gets interesting. Say you've connected 7 models for the first step and 6 for each of the others. That's 19 pieces of work, and 7 × 6 × 6 = 252 different voicebots.

## Finding a good one

There's no best combination. There's only one that's best for what you need. The caller hears a pause while all three steps happen, so they have to be fast. They also have to be good, and then you want them to be cheap.

And it's only as good as its weakest step. The smartest LLM can't save a call if the first model heard "Thursday" instead of "thirty".

![252 made-up voicebots, one for every dot. Say how fast and how good it has to be, and it picks the cheapest one that's left.](play:voices)

Being a little less strict with one of them can make a large difference in price. That's the kind of thing you only find when you can try them all.

## Saying it in fewer words

LLMs charge by the token, which is roughly a word or a piece of one. In a conversation that adds up, because the model has no memory. Everything it should know goes along with every request, again and again.

So before the text gets to the LLM, an optimizer goes over it. It uses regular expressions, which are patterns for finding things in text, and takes out what the model can do without. That saves 25 to 30% of the tokens, and nothing that matters gets lost.

It isn't another model. A pattern costs nothing, takes no time you could hear, and does the same thing every time.
