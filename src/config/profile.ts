// ─────────────────────────────────────────────────────────────────────────────
// PROFILE: the single source of truth for everything about you.
//
// Edit this file to update the portfolio. The desktop apps (readme.txt,
// Projects, Contacts, Terminal, LeetCode) and the agent-facing /agents.txt and
// /llms.txt all read from here, so a change shows up everywhere at once.
// ─────────────────────────────────────────────────────────────────────────────

export interface Project {
  name: string;
  /** One sentence on what it does. Shown to AI agents in /agents.txt. */
  description?: string;
  stack: string[];
  url: string;
  icon: string;
  type: string;
}

export interface Experience {
  title: string;
  company: string;
  period: string;
  highlights: string[];
}

export const profile = {
  /** Bump this whenever you edit the file. Shown in /agents.txt. */
  lastUpdated: '2026-12-10',

  name: 'Sudhanshu Bhartiya',
  firstName: 'Sudhanshu',
  role: 'Full Stack Developer Intern',
  company: 'Bajaj Finserv Health',
  headline: 'Full-stack developer building robust web apps & keeping the 90s alive.',
  status: 'Open to opportunities',

  // readme.txt (About window)
  about: [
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

  experience: [
    {
      title: 'Full Stack Developer Intern',
      company: 'Bajaj Finserv Health',
      period: 'May 2026 – Present',
      highlights: [
        'Contributing to highly interactive web applications using Next.js',
        'Optimizing database queries and API endpoints for improved performance',
        'Collaborating in agile sprints with design teams to ship quality features',
      ],
    },
  ] as Experience[],

  // Grouped skills. Each group becomes a row in the Contacts → LinkedIn table,
  // a section of the Terminal `skills` command, and a line in /agents.txt.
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
      stack: ['Langchain', 'Express.js', 'React'],
      url: 'https://docqna.sudhanshucodes.me/',
      icon: '📄',
      type: 'Web App',
    },
    {
      name: 'Termi-Chat',
      stack: ['Socket.io'],
      url: 'https://github.com/Sudhanshu5669/Termi-Chat',
      icon: '👾',
      type: 'CLI Tool',
    },
    {
      name: 'Mind Space',
      stack: ['Node', 'Docker', 'Python'],
      url: 'https://github.com/Sudhanshu5669/Mind-Space',
      icon: '🧠',
      type: 'Application',
    },
    {
      name: 'Windows Portfolio',
      description: 'This site: a Windows 95-style desktop portfolio with draggable windows and working apps.',
      stack: ['Next.js', 'React', 'TypeScript'],
      url: 'https://github.com/Sudhanshu5669/Windows-styled-Portfolio',
      icon: '🪟',
      type: 'Portfolio',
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
};
