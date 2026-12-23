---
description: One file remembers everything a coding agent does, and the board and the lessons both come out of it.
---

A coding agent can build a whole project while you're making tea. When you come back, the code is there and you've learned nothing. devstory sits next to the agent. It makes it plan in small tickets, shows those on a live board, and turns every finished one into a lesson at your level.

![Everything meets in one file. The agent's side only writes to it, and your side only reads it.](diagram:devstory)

It's an MCP server, which means that any agent that speaks the protocol can use it: Claude Code, Codex, Gemini CLI, Antigravity, Cursor. It has no dependencies. It's Node.js and nothing else.

## One file that remembers

There is no database. Everything that happens is a line of JSON at the end of `.devstory/events.jsonl`, inside your project: a plan was made, a ticket was started, an attempt failed, a lesson was written. No line is ever changed or deleted.

To find out what the board looks like, you start with an empty one and go through the lines. The function that does this is called a reducer, and there is exactly one of it. The server uses it, the hooks use it, and so does your browser, so they can't disagree about what's true.

It also means you can stop anywhere. Drag the slider and you get the board as it was at that moment.

![A made-up project. Nothing here is stored except the events: the board is worked out again every time you move the slider.](play:replay)

Two things in there are worth a closer look. A ticket never gets marked as ready. It is ready as soon as everything it builds on is done, so nobody can forget to update it. And when an agent fails, the ticket goes back in the pool. After the second time it needs a stronger agent, which is why the last try goes to someone else.

## Agents that don't trip over each other

Several agents can work on one board, and two of them may want the same ticket. A database would lock it. Here an agent adds a line that says "I'm taking this one", and then reads the file again. Whoever's line came first has the ticket. The other one sees that and picks something else.

```js
store.append({ type: 'ticket.claimed', ticketId: t.id, agent: agent.id, instance });
if (store.state().tickets[t.id].claimedBy?.instance !== instance) return false; // someone else got there first
```

## A plan has to earn its place

Agents love to start typing. devstory sends a plan back if there was no research for it, if it doesn't know how good you are at the things it uses, if tickets depend on each other in a circle, or if one doesn't say how you can tell that it's done.

Other things only get a warning: a ticket that's too large, a plan without any tests, a title that is really three jobs joined by "and".

## The cheapest agent that can do it

Not every ticket needs the best model. Each one gets a tier from 1 to 3 when it's planned. Agreeing on an interface is a 3, because a mistake in there spreads to everything on top of it. Writing docs is a 1.

`devstory run` hands them out by itself. Every agent works in a git worktree of its own, so they never edit the same folder.

![How one ticket gets done. A failure goes around again, and after six of them it stops and asks you.](diagram:devstory-run)

Between agents of the same tier it starts with the list price. Once each has enough attempts at a kind of ticket, it looks at what they really cost: the price of an attempt, divided by how often it works out. A cheap agent that fails half the time isn't cheap.

Before anything is merged, an agent from another vendor reads the change, if you have one. Different models miss different things, and none of them is a good judge of its own work.

## The board

The hub is a small web server on your own computer. It watches the file and sends every new line to the open boards, so they move while the agent works. It only listens to your machine, it turns away requests that come from other websites, and after half an hour with nobody watching it goes home.

## The lesson

When a ticket is done, the agent writes down what it did, why, what it decided against, and an exercise. How deep that goes depends on you. If a ticket uses React and SQL, and you know React but not SQL, it's written for someone who is new to SQL.

If you have never used something at all, there should be a ticket before it that only teaches you that. The plan gets a warning if there isn't.

You can watch a sample project being built without any agent: `npx @sudhanshu5669/devstory demo --live`.
