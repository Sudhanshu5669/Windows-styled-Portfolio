---
description: Upload a PDF and ask it things. The model only gets to see the four pieces of it that matter.
---

A language model knows a lot, but it has never read your PDF. You could paste the whole thing into the question. That's slow and expensive, and with a long document the answer drowns in it. DocChat finds the few paragraphs that matter first, and only shows the model those. This is called retrieval-augmented generation, or RAG.

![Two trips through the same machine. The PDF goes along the top once. Every question takes the shorter way.](diagram:docchat-rag)

## Reading the PDF

A PDF doesn't contain paragraphs. It contains instructions for putting letters on a page, so the text that comes out is full of line breaks in the middle of sentences. DocChat takes those out before it does anything else.

The file itself never touches a disk. It stays in memory until the text is out, and then it's gone.

## Cutting it up

Next, the text is cut into chunks of about 1,000 characters. Where you cut matters more than you'd think. Cut too large, and a chunk is about five things at once. Cut too small, and it isn't about anything.

If a sentence ends in the second half of a chunk, the chunk ends there too. And every chunk begins with the last 200 characters of the one before, so that something said right at the border is whole in at least one of them.

![This is the code DocChat uses, on a short text and with smaller chunks. What a chunk shares with the one before is orange. Ask something to see which two chunks it would send along. This demo compares words, the real one compares meaning.](play:chunks)

Try it with short chunks and nothing shared. At some point the answer is still in the document, but no single chunk has all of it.

## Turning text into numbers

Every chunk goes through an embedding model, which turns it into 3,072 numbers. You can think of those as a place on a map with 3,072 directions. Texts that mean the same end up near each other, even when they don't share a word.

The places are kept in Qdrant, a database that's built to answer one question very fast: what is closest to this?

Your question goes through the same model, so it lands on the same map. The four chunks around it are the ones that matter.

## Only your own documents

Everyone's chunks are in one collection, and each has the id of its owner. A search always comes with a filter for the person who's signed in. That happens inside Qdrant, during the search, so someone else's chunk can't turn up and then get removed. It's never found in the first place.

```js
const retriever = vectorStore.asRetriever({
  k: 4,
  filter: { must: [{ key: 'metadata.userId', match: { value: parseInt(req.user.id) } }] },
});
```

Who you are comes from a signed token in a cookie that JavaScript can't read.

## Asking

The prompt is short. It has the four chunks, the question, and one important rule: answer only from what's above. If it isn't there, say so. The temperature is 0, so the model picks the most likely words and doesn't get creative with your contract.

That rule is what makes it useful. A chatbot that says "I couldn't find that" is worth more than one that always has an answer.

## Living on free plans

It runs on serverless functions, and that shaped a few things. There's no moment when "the server starts", so the first request that needs the collection makes sure it exists. Requests can't be larger than 4.5 MB, so a PDF can have up to 4. And a free database gets put to sleep when nobody uses it, so once a day something knocks on the door and asks how it's doing.
