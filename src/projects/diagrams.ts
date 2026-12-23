// The diagrams on the project pages. The one with the same name as a project is also the small picture in the list of projects.

export interface Box {
  name: string;
  /** A few words on what it does. */
  text?: string;
  /** What keeps data is drawn as a cylinder. What isn't part of the project gets a dotted frame. */
  kind?: 'store' | 'outside';
  /** The one everything turns around. Every diagram has exactly one. */
  main?: boolean;
}

export interface Spec {
  boxes: Record<string, Box>;
  /** From, to, and what goes along the line if that isn't obvious. */
  lines: [from: string, to: string, label?: string][];
  /** Where the boxes are, on a wide screen and on a phone. It works like grid-template-areas in CSS: one word is one box, and a dot is an empty place. */
  wide: string[];
  narrow: string[];
}

export const DIAGRAMS: Record<string, Spec> = {
  'claims-automation': {
    boxes: {
      database: { name: 'Database', text: 'Knows all the claims of the day', kind: 'store' },
      orchestrator: { name: 'Orchestrator', text: 'One VM. Checks every 5 minutes what has to be done', main: true },
      kafka: { name: 'Kafka', text: 'Holds the work until somebody takes it', kind: 'store' },
      one: { name: 'Worker 1' },
      two: { name: 'Worker 2' },
      three: { name: 'Worker 3' },
    },
    lines: [['database', 'orchestrator'], ['orchestrator', 'kafka'], ['kafka', 'one'], ['kafka', 'two'], ['kafka', 'three']],
    wide: ['database orchestrator kafka one', 'database orchestrator kafka two', 'database orchestrator kafka three'],
    narrow: ['database database database', 'orchestrator orchestrator orchestrator', 'kafka kafka kafka', 'one two three'],
  },

  'claims-automation-jobs': {
    boxes: {
      cron: { name: 'Every 5 minutes', text: 'Once for each workflow', main: true },
      event: { name: 'One event', text: 'Says what has to happen' },
      worker: { name: 'One worker', text: 'Does the job' },
      ids: { name: 'All claim IDs', text: 'Of that day, one message each' },
      workers: { name: 'All workers', text: 'Take them one by one' },
    },
    lines: [['cron', 'event'], ['event', 'worker'], ['cron', 'ids'], ['ids', 'workers']],
    wide: ['cron event worker', 'cron ids workers'],
    narrow: ['cron cron', 'event ids', 'worker workers'],
  },

  'voicebot-pipeline': {
    boxes: {
      caller: { name: 'Caller', text: 'Says something, and waits', kind: 'outside' },
      stt: { name: 'Speech to text', text: 'Any model' },
      optimizer: { name: 'Token optimizer', text: 'Saves 25 to 30% of the tokens' },
      llm: { name: 'LLM', text: 'Any model. Works out what to say', main: true },
      tts: { name: 'Text to speech', text: 'Any model. Says it out loud' },
    },
    lines: [['caller', 'stt'], ['stt', 'optimizer'], ['optimizer', 'llm'], ['llm', 'tts'], ['tts', 'caller']],
    wide: ['caller stt optimizer llm', 'caller tts tts llm'],
    narrow: ['caller caller', 'stt tts', 'optimizer tts', 'llm llm'],
  },

  'auto-slop': {
    boxes: {
      config: { name: 'worker.yaml', text: 'What to make, when, and for which channel', kind: 'store' },
      worker: { name: 'Worker', text: 'Wakes up when a video is due. One at a time', main: true },
      source: { name: 'Source', text: 'One for every kind of video' },
      video: { name: 'Video', text: 'With a title and a description' },
      publish: { name: 'Publisher', text: 'Tells the source when it’s really online' },
      channels: { name: 'Channels', text: 'YouTube and Instagram', kind: 'outside' },
    },
    lines: [['config', 'worker'], ['worker', 'source'], ['source', 'video'], ['video', 'publish'], ['publish', 'source'], ['publish', 'channels']],
    wide: ['config worker source video', '. channels publish publish'],
    narrow: ['config worker', 'video source', 'publish publish', 'channels channels'],
  },

  'auto-slop-video': {
    boxes: {
      script: { name: 'Script', text: 'Written by an LLM' },
      voice: { name: 'Voice', text: 'Reads it out loud' },
      timing: { name: 'Timing', text: 'When each word is spoken', main: true },
      plan: { name: 'Picture plan', text: 'Marks where a picture would help' },
      scenes: { name: 'Scenes', text: 'What you see, and from when to when' },
      images: { name: 'Pictures', text: 'Found or generated' },
      movie: { name: 'Movie', text: 'FFmpeg puts it together, with captions' },
    },
    lines: [['script', 'voice'], ['voice', 'timing'], ['timing', 'scenes'], ['script', 'plan'], ['plan', 'scenes'], ['scenes', 'images'], ['images', 'movie']],
    wide: ['script voice timing scenes', 'script plan plan scenes', '. movie movie images'],
    narrow: ['script script', 'voice plan', 'timing plan', 'scenes scenes', 'images movie'],
  },

  devstory: {
    boxes: {
      agent: { name: 'Coding agent', text: 'Claude Code, Codex, Gemini CLI, Cursor', kind: 'outside' },
      mcp: { name: 'MCP server', text: 'The tools, and a review of every plan' },
      hooks: { name: 'Hooks', text: 'Note which files were edited' },
      log: { name: 'events.jsonl', text: 'Everything that happened, in order. Lines are only ever added', kind: 'store', main: true },
      hub: { name: 'Hub', text: 'Follows the log and streams what’s new' },
      board: { name: 'Board', text: 'Turns events into tickets, in the browser' },
    },
    lines: [['agent', 'mcp'], ['agent', 'hooks'], ['mcp', 'log'], ['hooks', 'log'], ['log', 'hub'], ['hub', 'board']],
    wide: ['agent mcp log hub', 'agent hooks log board'],
    narrow: ['agent agent', 'mcp hooks', 'log log', 'hub hub', 'board board'],
  },

  'devstory-run': {
    boxes: {
      ready: { name: 'Ready ticket', text: 'Everything it builds on is done' },
      pick: { name: 'Pick an agent', text: 'The cheapest one that’s strong enough', main: true },
      agent: { name: 'Agent works', text: 'In its own git worktree, on its own branch' },
      review: { name: 'Review', text: 'By an agent from another vendor' },
      failed: { name: 'Failed attempt', text: 'After every second one, the ticket needs a stronger agent' },
      merge: { name: 'Merge', text: 'One at a time' },
    },
    lines: [['ready', 'pick'], ['pick', 'agent'], ['agent', 'review'], ['agent', 'failed'], ['review', 'failed'], ['failed', 'pick'], ['review', 'merge']],
    wide: ['ready pick agent agent', '. failed failed review', '. . . merge'],
    narrow: ['ready ready', 'pick pick', 'failed agent', 'failed review', '. merge'],
  },

  'applier-2': {
    boxes: {
      seed: { name: 'One link', text: 'Your GitHub, LinkedIn or own site', kind: 'outside' },
      crawl: { name: 'Crawlers', text: 'Clone every repo, follow links to your other profiles' },
      evidence: { name: 'Evidence', text: 'One fact each, with its source', kind: 'store', main: true },
      index: { name: 'Index', text: 'pgvector, OpenSearch or SQLite', kind: 'store' },
      job: { name: 'Job post', kind: 'outside' },
      asks: { name: 'Requirements', text: 'One by one' },
      match: { name: 'Matching', text: 'Finds the best evidence for each requirement' },
      pack: { name: 'Brief', text: 'How well you fit, what’s missing and what to show them' },
    },
    lines: [['seed', 'crawl'], ['crawl', 'evidence'], ['evidence', 'index'], ['job', 'asks'], ['asks', 'match'], ['index', 'match'], ['match', 'pack']],
    wide: ['seed crawl evidence index', 'job asks match match', '. . pack pack'],
    narrow: ['seed job', 'crawl asks', 'evidence asks', 'index asks', 'match match', 'pack pack'],
  },

  'applier-2-search': {
    boxes: {
      ask: { name: 'One requirement', text: '“Build and test REST APIs”' },
      dense: { name: 'Meaning', text: 'Compares vectors from a small BERT model' },
      words: { name: 'Words', text: 'BM25F, which counts a title for more' },
      fuse: { name: 'Fusion', text: 'Adds up both rankings and keeps the best 30' },
      rerank: { name: 'Reranker', text: 'Reads the requirement and each fact together', main: true },
      cover: { name: 'Coverage', text: 'From 0 to 1' },
    },
    lines: [['ask', 'dense'], ['ask', 'words'], ['dense', 'fuse'], ['words', 'fuse'], ['fuse', 'rerank'], ['rerank', 'cover']],
    wide: ['ask dense fuse rerank', 'ask words fuse cover'],
    narrow: ['ask ask', 'dense words', 'fuse fuse', 'rerank rerank', 'cover cover'],
  },

  'docchat-rag': {
    boxes: {
      pdf: { name: 'PDF', text: 'Up to 4 MB', kind: 'outside' },
      text: { name: 'Text', text: 'Taken out and tidied up' },
      chunks: { name: 'Chunks', text: '1,000 characters each' },
      question: { name: 'Question', text: 'As many as you like', kind: 'outside' },
      embed: { name: 'Embedding model', text: 'Turns text into 3,072 numbers' },
      qdrant: { name: 'Qdrant', text: 'Finds the 4 closest chunks', kind: 'store', main: true },
      prompt: { name: 'Prompt', text: 'Those chunks and the question' },
      gemini: { name: 'Gemini', text: 'May only use what’s in the prompt' },
      answer: { name: 'Answer' },
    },
    lines: [
      ['pdf', 'text'], ['text', 'chunks'], ['chunks', 'embed'], ['question', 'embed'], ['embed', 'qdrant'],
      ['question', 'prompt'], ['qdrant', 'prompt'], ['prompt', 'gemini'], ['gemini', 'answer'],
    ],
    wide: ['pdf text chunks embed', 'question question question embed', 'answer gemini prompt qdrant'],
    narrow: ['pdf text', 'embed chunks', 'embed question', 'qdrant prompt', 'answer gemini'],
  },

  'mind-space': {
    boxes: {
      app: { name: 'Flutter app', text: 'You pick a mood and write about your day' },
      hive: { name: 'Hive', text: 'Keeps a copy of the diary on the phone', kind: 'store' },
      api: { name: 'Express server', text: 'Knows who you are from the session', main: true },
      sentiment: { name: 'Sentiment analysis', text: 'Python. Reads the entry' },
      db: { name: 'PostgreSQL', text: 'Through Drizzle ORM', kind: 'store' },
    },
    lines: [['app', 'api', 'entry'], ['api', 'app', 'levels'], ['app', 'hive'], ['api', 'sentiment'], ['api', 'db']],
    wide: ['app api sentiment', 'hive api db'],
    narrow: ['app app', 'hive api', 'sentiment api', '. db'],
  },

  'termi-chat': {
    boxes: {
      you: { name: 'Your terminal', text: 'Every line you type is a message' },
      server: { name: 'Socket.io server', text: 'Passes it on to everyone else in the room', main: true },
      rooms: { name: 'Rooms', text: 'A name, and how many people are in it', kind: 'store' },
      friend: { name: 'Same room', text: 'Gets it right away' },
      other: { name: 'Another room', text: 'Never hears of it' },
    },
    lines: [['you', 'server'], ['server', 'friend'], ['server', 'rooms']],
    wide: ['you server friend', '. rooms other'],
    narrow: ['you you', 'server rooms', 'friend other'],
  },

  'this-website': {
    boxes: {
      profile: { name: 'profile.ts', text: 'Everything about me, once', kind: 'store', main: true },
      content: { name: 'content/', text: 'Posts and these pages, in Markdown', kind: 'store' },
      build: { name: 'Build', text: 'Turns every page into a file before anyone asks for it' },
      pages: { name: 'Pages', text: 'Plain HTML that works without JavaScript' },
      agents: { name: '/llms.txt', text: 'The same, as text for AI agents' },
      dots: { name: 'Dots', text: 'Fetched last, once you can already read' },
    },
    lines: [['profile', 'build'], ['content', 'build'], ['build', 'pages'], ['build', 'agents'], ['pages', 'dots']],
    wide: ['profile build pages dots', 'content build agents .'],
    narrow: ['profile content', 'build build', 'pages agents', 'dots .'],
  },

  'this-website-dots': {
    boxes: {
      layout: { name: 'Layout', text: 'JavaScript gives every dot a place, once' },
      rest: { name: 'Resting places', text: '16 bytes a dot, on the graphics card', kind: 'store' },
      frame: { name: 'Every frame', text: 'Only a few numbers, like the time and where your cursor is' },
      move: { name: 'Move', text: 'A spring pulls each dot to its place', main: true },
      state: { name: 'Positions', text: 'Read from one copy, written to the other', kind: 'store' },
      draw: { name: 'Draw', text: 'Large dots for shadow, small ones for light' },
    },
    lines: [['layout', 'rest'], ['rest', 'move'], ['frame', 'move'], ['move', 'state'], ['state', 'move'], ['move', 'draw']],
    wide: ['layout rest move draw', 'frame frame move .', '. . state .'],
    narrow: ['layout frame', 'rest frame', 'move move', 'state draw'],
  },
};
