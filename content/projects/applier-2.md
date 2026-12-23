---
description: Give it one link to yourself and a job. It finds the proof that you can do it, one requirement at a time.
---

Most tools compare your resume with a job description and give you a percentage. That tells you how alike two texts are. Applier-2 asks something else: for each thing this company wants, what have you done that shows it, and where can they see it?

![From one link to a brief. Everything in the middle is about collecting facts and keeping track of where they came from.](diagram:applier-2)

## Facts with an address

You give it one link. The crawlers follow it to your other profiles and read what they find: every repository is cloned and counted, along with your commits, your pull requests to other people's projects, your LeetCode and Codeforces numbers, and your resume one bullet at a time.

Cloning sounds like a detour, but the GitHub API only allows 60 requests an hour without a token. A clone has everything in it and doesn't count.

What comes out is a pile of evidence. Every piece is one fact with a kind, a date and a link to where it was found. Nothing later on is allowed to say something about you that isn't in that pile.

## Two ways to search

The job description gets split into separate requirements. For each of them, Applier-2 looks through the evidence in two ways at once.

![How one requirement finds its proof.](diagram:applier-2-search)

The first compares meaning. A small BERT model turns every text into a list of numbers, and texts that mean the same end up close to each other. It knows that "endpoints" has something to do with "REST APIs".

The second compares words, with BM25F. That's better at names. If a job asks for Kafka, you want the fact that says Kafka.

The scores of these two can't be added up, because they don't measure the same thing. So only the places count. First place in a list is worth 1/61, second is 1/62, and so on, and a fact that's high up in both lists wins. That's called reciprocal rank fusion, and it's four lines of code:

```python
out: dict[str, float] = {}
for ranking in rankings:
    for r, cid in enumerate(ranking):
        out[cid] = out.get(cid, 0.0) + 1.0 / (RRF_K + r + 1)
```

## A second opinion

Both searches have the same weakness: they reward the right words. A README that says "end to end" looks a lot like experience with end-to-end testing.

So the best 30 go to a reranker. It's a larger model that reads the requirement and the fact together, and answers one question: does this prove that? It's far too slow to read everything, and very good at the last step.

![Five made-up facts, with the real formulas. Go through the steps from left to right and watch what happens to the README.](play:fusion)

What somebody says about themselves also counts for less than what they did. A skill in a list is worth 70% of the same thing in code.

## Why 30

That number was measured. For two samples of 150 requirements, the reranker judged every single fact, which gives you the right answers. Then each search had to find them. The best fact was in the first 10 for about 56 to 62% of the requirements, and in the first 30 for about 74%.

The same test showed that one of my extra fields made no difference at all. Its weight is now zero.

## One number, and everything behind it

The final score is 55% how well the requirements are covered and 45% how well your skills match. Things that nobody can prove, like "good team player", are left out and listed separately.

The score isn't the point, though. The brief keeps every requirement next to the fact that answers it. You see which projects to lead with, what to say, and which requirements you have nothing for. If you don't agree with a line, you can click through to where it came from.

## Where it runs

On your own computer. Both models run locally with ONNX, on the graphics card if there is one. Every vector and every answer from the reranker is saved, so the second run only looks at what's new. The index can be Postgres with pgvector, OpenSearch or a plain SQLite file, and it's never the original. If it breaks, you build it again from the evidence.
