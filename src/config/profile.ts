// PROFILE: the single source of truth for everything about you.
//
// Edit this file to update the portfolio. The pages, the old desktop, /llms.txt
// and the search-engine data all read from here, so a change shows up everywhere.
//
// Education can have a `trunk`: what its trunk on the banyan says, on the experience page. Without one
// it says the degree, and how long that took.
//
// Blog posts are separate: each one is a file in content/blog. So are the pages about projects, in content/projects.

export interface Project {
  name: string;
  /** What it does, in a sentence or two. The front page and the list of projects only show the first one. */
  description: string;
  stack: string[];
  /** The code, or the live version. Leave it out if neither is public. */
  url?: string;
  /** The company it was built for, if it wasn't for myself. */
  for?: string;
  /** Shown in the desktop's Projects window. */
  icon: string;
  type: string;
  /**
   * Takes it off the site: the pages, the desktop and /llms.txt. What is written about it stays in content/projects, so
   * taking this out again brings everything back. Every other project needs a page there, about how it works, and a diagram
   * in src/projects/diagrams.ts.
   */
  hidden?: boolean;
}

export interface Experience {
  title: string;
  company: string;
  /** Like "May 2026 - Present". The banyan on the experience page reads it. */
  period: string;
  highlights: string[];
}

export interface Education {
  degree: string;
  school: string;
  place: string;
  /** Like "Aug 2023 - May 2027". */
  period: string;
  note?: string;
  trunk?: string;
}

export interface Track {
  title: string;
  by: string;
  year: number;
  /** An MP3 in public/music. How long and how loud it is gets read from that. */
  file: string;
}

export interface Story {
  title: string;
  /** One for each paragraph. While there is none, the page says "Coming soon". */
  text?: string[];
  music?: Track[];
}

export const profile = {
  /** Bump this whenever you edit the file. Shown in /llms.txt. */
  lastUpdated: '2026-12-24',

  name: 'Sudhanshu Bhartiya',
  firstName: 'Sudhanshu',
  role: 'Software Engineer Intern',
  company: 'Bajaj Finserv Health',
  headline: 'Full-stack developer building scalable agentic solutions and occasionally experimenting how far I can push a single AI model.',
  status: 'Open to opportunities',

  /** Under your name on the front page. Keep it to about 25 words. */
  intro:
    'Software engineer intern at Bajaj Finserv Health, building scalable agentic solutions and occasionally experimenting how far I can push a single AI model. Open to opportunities.',

  /** The front page, one entry per section. The first one needs no heading. */
  about: [
    {
      body: "I enjoy building things, especially automating stuff. Plus I am a bit obsessive about details and making everything look as fabulous as possible. My portfolio is born out of that obsession. If you need a problem solved and care about making your brand look good, I might be the answer you've been looking for.",
    },
    {
      heading: 'Beyond the IDE',
      body: 'I make music in my free time, mostly lo-fi, trap and drill, under the alias SYNTHXX. When I get bored I write novels, long-form fiction where my imagination has room to unfold. The latest one, The Shadow Of Elysium, has over 3K views. My favourite part of the day is still creating something out of lines of code.',
    },
    {
      heading: 'Why this site exists',
      body: "This isn't the first portfolio I've made. I looked at a lot of other people's and didn't want mine to be a replica of any of them. The last one was an entire Windows 95 desktop, and it ended by saying I might just change it into something else one day. So I did. The old one is still running, if you go looking.",
    },
  ] as { heading?: string; body: string }[],

  experience: [
    {
      title: 'Software Engineer Intern',
      company: 'Bajaj Finserv Health',
      period: 'May 2026 - Present',
      highlights: [
        'Built a model-agnostic voice pipeline with 250+ model combinations across STT, LLM and TTS, cutting voicebot cost by 60% and improving quality and latency',
        'Built a regex-based token optimizer that cut LLM token usage by about 25 to 30% with zero context loss',
        'Built a distributed backend for claims automation that processes 50,000 claims and 200,000 to 400,000 documents a day',
        'Designed it for peaks of 1,000,000 claims a day across a multi-VM cluster, with load balancing and fault tolerance',
      ],
    },
  ] as Experience[],

  education: [
    {
      degree: 'BE in Computer Science',
      school: 'Chitkara University',
      place: 'Baddi, Himachal Pradesh',
      period: 'Aug 2023 - May 2027',
      note: 'CGPA 9.22',
      trunk: 'BE in Computer Science',
    },
  ] as Education[],

  hackathons: [
    {
      name: 'Generational Hacks 2026',
      note: "Second runner-up, with a web crawler that works without any LLM. From a single point of contact it uncovers someone's personal information and digital footprint, and then helps them erase it.",
    },
    {
      name: 'HackerRank Orchestrate',
      note: "Built an AI agent that works out where a marketing agency should spend what's left of its clients' ad budgets. It digs through the reports, looks at the ads themselves, and code checks every plan it makes.",
    },
  ],

  /** The page "Behind the code…". */
  stories: [
    {
      title: 'SYNTHXX: You made music bro?',
      music: [{ title: 'Reggaeton', by: 'SYNTHXX', year: 2023, file: 'synthxx-reggae.mp3' }],
    },
  ] as Story[],

  // The other trunks of the banyan. These are only on the tree, not on the page or in /llms.txt.
  trunks: [
    'Agentic AI enthusiast',
    'Version Control with Git and GitHub',
    'Command Line in Linux',
    'HackerRank Orchestrate',
    'Java (OOP Concepts)',
    'C++ (OOP and Problem Solving)',
    'Node.js',
  ] as string[],

  // Grouped skills. Used by the front page, the desktop and /llms.txt.
  skills: [
    { label: 'Languages',  items: ['C++', 'Java', 'C', 'JavaScript', 'Rust', 'TypeScript', 'Python', 'Go'] },
    { label: 'Frontend',   items: ['React', 'Next.js', 'Tailwind CSS'] },
    { label: 'Mobile',     items: ['React Native', 'Flutter'] },
    { label: 'Backend',    items: ['Node.js', 'Express', 'FastAPI', 'Hono', 'Kafka', 'PostgreSQL', 'MySQL', 'MongoDB', 'Drizzle ORM'] },
    { label: 'AI / Data',  items: ['LangChain', 'Qdrant'] },
    { label: 'Toolchain',  items: ['Linux', 'Git', 'Docker', 'Vercel'] },
    { label: 'Core',       items: ['DSA', 'OOP', 'REST APIs', 'SQL', 'Operating Systems', 'Computer Networks', 'DBMS'] },
  ],

  projects: [
    {
      name: 'Claims Automation',
      description:
        'A distributed backend that processes 50,000 claims and 200,000 to 400,000 documents a day. An orchestrator puts the work in Kafka, and a group of worker VMs that can grow at any time takes it from there. It is designed for peaks of 1,000,000 claims a day.',
      stack: ['Kafka', 'Azure VM scale sets', 'load balancing', 'fault tolerance'],
      for: 'Bajaj Finserv Health',
      icon: '🧾',
      type: 'Backend',
    },
    {
      name: 'Voicebot Pipeline',
      description:
        "A voicebot that works with any model, and has more than 250 combinations to choose from. That cut its cost by 60% and made it faster and better, and a token optimizer saves another 25 to 30% of the LLM's tokens.",
      stack: ['Speech to text', 'LLM', 'text to speech'],
      for: 'Bajaj Finserv Health',
      icon: '🎙️',
      type: 'Model-agnostic voice pipeline',
    },
    {
      name: 'Applier-2',
      description:
        "Works out why you'd get a job, and what to show the company. It reads your GitHub, LeetCode, Codeforces, LinkedIn and resume, scores a job one requirement at a time, and traces every claim back to its source.",
      stack: ['Python', 'ONNX', 'Hugging Face', 'pgvector', 'hybrid search', 'cross-encoder reranking'],
      url: 'https://github.com/Sudhanshu5669/applier-2',
      icon: '🎯',
      type: 'CLI tool',
    },
    {
      name: 'devstory',
      description:
        "Turns a coding agent's work into tickets on a live board, and every finished ticket into a lesson. Lessons are paced to your skill level, plans without research get sent back, and it works with Claude Code, Codex, Gemini CLI, Antigravity and Cursor.",
      stack: ['Node.js', 'MCP', 'npm'],
      url: 'https://github.com/Sudhanshu5669/dev-story',
      icon: '📋',
      type: 'Open-source MCP server',
    },
    {
      name: 'Auto-Slop',
      description:
        'Makes short videos all day and uploads them on its own. It writes a script, reads it out loud and cuts the pictures to it, and picks its chat stories by how I rated them on my phone.',
      stack: ['Python', 'FastAPI', 'FFmpeg', 'Playwright', 'React', 'Supabase'],
      url: 'https://github.com/Sudhanshu5669/Auto-Slop',
      icon: '📼',
      type: 'Automation',
    },
    {
      name: 'DocChat RAG',
      description:
        'Upload a PDF and chat with it. Semantic search covers 300+ pages per document, relevant passages come back in under a second, and average query latency is 40% lower than naive full-text search.',
      stack: ['LangChain', 'Qdrant', 'Express.js', 'React', 'Docker'],
      url: 'https://docqna.sudhanshucodes.me/',
      icon: '📄',
      type: 'Web app',
      hidden: true,
    },
    {
      name: 'Mind Space',
      description:
        'An AI-powered mental health tracker. You keep a journal, sentiment analysis turns it into personal feedback, and everything you write is stored encrypted.',
      stack: ['Flutter', 'Node.js', 'Express', 'Python', 'PostgreSQL', 'Drizzle ORM', 'Docker'],
      url: 'https://github.com/Sudhanshu5669/Mind-Space',
      icon: '🧠',
      type: 'Mobile app',
      hidden: true,
    },
    {
      name: 'Termi-Chat',
      description: 'A chat app that lives entirely in the terminal, with messages sent over Socket.io.',
      stack: ['Node.js', 'Socket.io'],
      url: 'https://github.com/Sudhanshu5669/Termi-Chat',
      icon: '👾',
      type: 'CLI tool',
      hidden: true,
    },
    {
      name: 'This website',
      description:
        'Almost every drawing here is the same 16,000 dots rearranging themselves, moved entirely on the graphics card with plain WebGL2 and no 3D library.',
      stack: ['Next.js', 'React', 'TypeScript', 'WebGL2'],
      url: 'https://github.com/Sudhanshu5669/Windows-styled-Portfolio',
      icon: '🌊',
      type: 'Website',
      hidden: true,
    },
    {
      name: 'Windows Portfolio',
      description: 'My previous portfolio: a Windows 95-style desktop with draggable windows and working apps.',
      stack: ['Next.js', 'React', 'TypeScript'],
      url: 'https://github.com/Sudhanshu5669/Windows-styled-Portfolio',
      icon: '🪟',
      type: 'Portfolio',
      hidden: true,
    },
  ] as Project[],

  links: {
    githubUsername: 'sudhanshu5669',
    github: 'https://github.com/sudhanshu5669',
    linkedin: 'https://www.linkedin.com/in/sudhanshu-bhartiya',
    email: 'bhartiyasudhanshu5669@gmail.com',
    leetcodeUsername: 'sudhanshu_5669',
    leetcode: 'https://leetcode.com/u/sudhanshu_5669/',
    resume: '/files/resume.pdf',
  },

  /** readme.txt on the old desktop. Kept exactly as it was written at the time. */
  readme: [
    {
      heading: "Hey, I'm Sudhanshu.",
      body: `I'm a full-stack developer who genuinely enjoys
     the craft, not just shipping features,
but understanding why something works and making it work better. I built this portfolio because I
wanted a space that felt like me: a little retro, a little obsessive about detail, and impossible
to mistake for a template.`,
    },
    {
      heading: 'Beyond the IDE.',
      body: `I make music in my free time, mostly lo-fi, Trap and Drill under the alias SYNTHXX. I also write novels when i am bored; long-form fiction
    where I get to unfold my imagination. My latest novel is "The Shadow Of Elysium" with over 3K views across it's platform. Though ofcourse, my favourite
    part of the day is always creating something out of lines of code.`,
    },
    {
      heading: 'Why this portfolio exists.',
      body: `This isn't actually the first portfolio i ever made. I tried a lot of times before this, looked at so many people's portfolios and didn't want
    mine to just be a replica of everyone else's. I wanted to make something unique, something that lets me be creative. So, this is what my current portfolio
    looks like. Who knows, i might just change this to something else in the future again.`,
    },
  ],
};

/** The projects that are on the site, in order. */
export const shownProjects: Project[] = profile.projects.filter(project => !project.hidden);
