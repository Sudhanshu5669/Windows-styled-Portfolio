// PROFILE: the single source of truth for everything about you.
//
// Edit this file to update the portfolio. The pages, the old desktop, /llms.txt
// and the search-engine data all read from here, so a change shows up everywhere.
//
// Blog posts are separate: each one is a file in content/blog.

export interface Project {
  name: string;
  /** What it does, in a sentence or two. The front page only shows the first one. */
  description: string;
  stack: string[];
  url: string;
  /** Shown in the desktop's Projects window. */
  icon: string;
  type: string;
  /** Leave it off the projects page. The desktop and /llms.txt still list it. */
  hidden?: boolean;
}

export interface Experience {
  title: string;
  company: string;
  period: string;
  highlights: string[];
}

export interface Education {
  degree: string;
  school: string;
  place: string;
  period: string;
  note?: string;
}

export const profile = {
  /** Bump this whenever you edit the file. Shown in /llms.txt. */
  lastUpdated: '2026-12-22',

  name: 'Sudhanshu Bhartiya',
  firstName: 'Sudhanshu',
  role: 'Full Stack Developer Intern',
  company: 'Bajaj Finserv Health',
  headline: 'Full-stack developer building robust web apps & keeping the 90s alive.',
  status: 'Open to opportunities',

  /** Under your name on the front page. Keep it to about 20 words. */
  intro:
    'Full-stack developer intern at Bajaj Finserv Health, building robust web apps and keeping the 90s alive. Open to opportunities.',

  /** The front page, one entry per section. The first one needs no heading. */
  about: [
    {
      body: "I genuinely enjoy the craft: not just shipping features, but understanding why something works and making it work better. I wanted this site to feel like me. A little retro, a little obsessive about detail, and impossible to mistake for a template.",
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
      title: 'Full Stack Developer Intern',
      company: 'Bajaj Finserv Health',
      period: 'May 2026 - Present',
      highlights: [
        'Contributing to highly interactive web applications using Next.js',
        'Optimizing database queries and API endpoints for improved performance',
        'Collaborating in agile sprints with design teams to ship quality features',
      ],
    },
  ] as Experience[],

  education: [
    {
      degree: 'BE in Computer Science',
      school: 'Chitkara University',
      place: 'Baddi, Himachal Pradesh',
      period: 'Aug 2023 - May 2027',
      note: 'CGPA 9.14',
    },
  ] as Education[],

  hackathons: [
    {
      name: 'Adobe India Hackathon',
      note: 'Took an idea to a prototype with a team, then presented it, all inside the time limit.',
    },
    {
      name: 'Spark 5 Hack India Hackathon',
      note: 'Worked on the project end to end: brainstorming, UI design and backend integration.',
    },
  ],

  certifications: [
    { name: 'Version Control with Git and GitHub', issuer: 'Coursera' },
    { name: 'Command Line in Linux', issuer: 'Coursera' },
    { name: 'Basic DSA Concepts', issuer: 'Abdul Bari, Udemy' },
    { name: 'Java (OOP Concepts)', issuer: 'Udemy' },
    { name: 'C++ (OOP and Problem Solving)', issuer: 'Udemy' },
    { name: 'C Language (Programming Basics)' },
  ] as { name: string; issuer?: string }[],

  // Grouped skills. Used by the front page, the desktop and /llms.txt.
  skills: [
    { label: 'Languages',  items: ['C++', 'Java', 'C', 'JavaScript', 'TypeScript', 'Python'] },
    { label: 'Frontend',   items: ['React', 'Next.js', 'Tailwind CSS'] },
    { label: 'Mobile',     items: ['React Native', 'Flutter'] },
    { label: 'Backend',    items: ['Node.js', 'Express', 'PostgreSQL', 'MySQL', 'MongoDB', 'Drizzle ORM'] },
    { label: 'AI / Data',  items: ['LangChain', 'Qdrant'] },
    { label: 'Toolchain',  items: ['Git', 'Docker', 'Vercel'] },
    { label: 'Core',       items: ['DSA', 'OOP', 'REST APIs', 'SQL', 'Operating Systems', 'Computer Networks', 'DBMS'] },
  ],

  projects: [
    {
      name: 'DocChat RAG',
      description:
        'Upload a PDF and chat with it. Semantic search covers 300+ pages per document, relevant passages come back in under a second, and average query latency is 40% lower than naive full-text search.',
      stack: ['LangChain', 'Qdrant', 'Express.js', 'React', 'Docker'],
      url: 'https://docqna.sudhanshucodes.me/',
      icon: '📄',
      type: 'Web app',
    },
    {
      name: 'Mind Space',
      description:
        'An AI-powered mental health tracker. You keep a journal, sentiment analysis turns it into personal feedback, and everything you write is stored encrypted.',
      stack: ['Flutter', 'Node.js', 'Express', 'Python', 'PostgreSQL', 'Drizzle ORM', 'Docker'],
      url: 'https://github.com/Sudhanshu5669/Mind-Space',
      icon: '🧠',
      type: 'Mobile app',
    },
    {
      name: 'Termi-Chat',
      description: 'A chat app that lives entirely in the terminal, with messages sent over Socket.io.',
      stack: ['Node.js', 'Socket.io'],
      url: 'https://github.com/Sudhanshu5669/Termi-Chat',
      icon: '👾',
      type: 'CLI tool',
    },
    {
      name: 'This website',
      description:
        'Every drawing here is the same 16,000 dots rearranging themselves, moved entirely on the graphics card with plain WebGL2 and no 3D library.',
      stack: ['Next.js', 'React', 'TypeScript', 'WebGL2'],
      url: 'https://github.com/Sudhanshu5669/Windows-styled-Portfolio',
      icon: '🌊',
      type: 'Website',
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
