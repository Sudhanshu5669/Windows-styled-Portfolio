---
description: 50,000 claims a day. One machine hands out the work, and a group of others gets it done.
---

This is what I work on at Bajaj Finserv Health: a distributed backend that processes 50,000 claims and 200,000 to 400,000 documents a day. One machine keeps an eye on what has to be done, a group of others does it, and a queue sits in between.

![The orchestrator only finds the work and puts it in the queue. All the processing happens on the workers.](diagram:claims-automation)

## What the numbers mean

50,000 claims a day sounds like a lot. Spread over 24 hours it's one every 1.7 seconds, and a single computer could keep up with that if a claim was just a form.

It isn't. There are four to eight documents for every claim, which makes two to five of them every second. And it's designed for a peak of 1,000,000 claims in a day. That's 20 times as much as usual, or almost 12 every second.

## Every five minutes

One virtual machine is in charge: the orchestrator. It has a cron job for every workflow, which is a timer that goes off every five minutes. Each time it asks the same question: is there something to do?

If there is, it doesn't do it itself. It leaves a message in Kafka, a queue that many machines can read from at the same time.

## Two kinds of jobs

![The same timer, and two ways to hand out the work.](diagram:claims-automation-jobs)

Some workflows are one piece of work. For those, the message is an event that says what has to happen. One of the workers picks it up and does the job.

Others are about the claims themselves, like extracting or approving them. Then the orchestrator gets the IDs of all the claims of that day from the database, and puts every one of them in a Kafka topic. The workers take them out one by one, and do everything else.

## Nobody gets told what to do

The orchestrator doesn't have to know which worker is free. A worker that's done just takes the next claim. If one gets a hard claim and needs longer, the others do more of the rest. That's load balancing, without anybody doing the balancing.

It also helps when something breaks. The line is in Kafka and not on a worker, so losing a worker doesn't lose the line. What it was working on goes to somebody else.

![A tiny made-up version. Start it, then add workers or take some away while they're busy.](play:workers)

Take all of them away, and the claims just wait. Bring one back, and it goes on where the others stopped.

## As many as it takes

The workers are an Azure scale set. That's a group of virtual machines that can be made larger or smaller at any time. A new one doesn't have to be introduced to anybody. It starts taking claims out of the same topic, and the line gets shorter faster.

That's what makes the peak possible. For the orchestrator, a day with a million claims is the same job with a longer list. There are just more workers at the other end.
