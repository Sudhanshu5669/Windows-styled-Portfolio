---
description: Chat rooms in a terminal. Sixty lines of server, fifty of client, and no memory at all.
---

If you already have a terminal open, you don't need another app to say hello. Termi-Chat is one command. It shows you the rooms, you type a name, and from then on every line you write goes to everyone in there.

![One line on its way through the server. The room next door never hears of it.](diagram:termi-chat)

## A connection that stays open

Normally a program asks a server for something, gets an answer and hangs up. That's no good for a chat, because the server has to be able to speak first. Socket.io keeps the connection open, so both sides can send something whenever they like. If it breaks, it connects again by itself.

On top of that, there are only a few kinds of messages: what rooms are there, let me into this one, and here's a line for the others.

## What a room is

A room is a name and a number: how many people are in it. That's all the server knows.

You don't create one. You join it, and if you're the first, it now exists. When the last person leaves, the number is zero and the room is gone. Nobody has to clean up.

![Three terminals and the server they're connected to. Type something, then send somebody to the other room.](play:rooms)

Notice that your own message doesn't come back to you. It's already on your screen, because you typed it there. So the server sends it to everyone in the room except you:

```js
socket.to(socket.currentRoom).emit('room_message', {
  sender: socket.id.slice(0, 4),
  text: msg
});
```

## Who said that

There are no accounts. Every connection gets a random id, and the first four characters of it are your name. Come back tomorrow and you're somebody else.

## What it doesn't do

The server never writes anything down. Lines go through it and are gone. If you join a room late, you've missed what was said, just like when you walk into a real one.

That's also why it's so short. No database, no passwords, no history to look after. The part that took thinking about is the counting: people don't only leave by saying goodbye. They also close the window or lose their connection, and the number has to go down then too.

## Running your own

The client asks for the address of the server in `CHAT_SERVER_URL`. Start `server.js` on any machine, point the client at it, and you have a chat that belongs to you.
