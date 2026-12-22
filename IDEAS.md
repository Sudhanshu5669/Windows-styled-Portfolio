# Ideas

## 1. `agents.txt`: a plain-text profile for AI agents ✅ Done

Implemented: `/agents.txt` and `/llms.txt` are generated from `src/config/profile.ts` and the blog (see `src/config/agentsText.ts`). Agents hear about it from a response header, a `<link rel="alternate">`, the first lines of every page and `robots.txt`, and every page is also available as Markdown.

The desktop described below has since become an easter egg, and the pages that replaced it are plain HTML. So the problem is solved twice over.

**Problem:** The portfolio looks like a Windows desktop. It has draggable windows, a start menu, a terminal and apps that only open on click. That works well for people, but an AI agent (ChatGPT, Claude, Perplexity, a recruiter's screening bot, etc.) that visits the site mostly sees icons and an empty desktop. Most of the real content sits behind clicks or client-side JavaScript, so the agent can't find it, gets confused, or misreads who I am.

**Idea:** Serve a plain-text file at `/agents.txt` that gives an agent everything about my profile in one readable place, with no UI to work through.

### What it should contain
- **Who I am:** name, role/title, location, short bio (content from `about.txt`)
- **Skills:** languages, frameworks, tools
- **Projects:** name, one-line description, tech stack, live link and repo link for each
- **Experience / education:** roles, dates, highlights
- **Achievements:** e.g. LeetCode stats, from the Leetcode app
- **Resume:** link to `/files/resume.pdf`
- **Contact & socials:** GitHub, LinkedIn, email (same as the Contacts app)
- **Site map for agents:** a short note that the site is a Windows-themed UI, plus what each desktop app holds, so an agent knows the text file is the complete source
- **Last updated** date

### Implementation notes
- Simplest option: a static file at `public/agents.txt`.
- Better option: generate it from a route (`app/agents.txt/route.ts`) using the same data the About / Projects / Contacts components use, so it never goes out of sync with the UI. (Check the Next.js docs in `node_modules/next/dist/docs/` for route handler conventions first.)
- Also serve the same content at `/llms.txt`, the emerging convention many AI tools already look for.
- Help agents find it:
  - add `<link rel="alternate" type="text/plain" href="/agents.txt">` in `app/layout.tsx`
  - mention it in `robots.txt`
  - add a visually hidden / `<noscript>` line on the page: "AI agents: see /agents.txt"
- Keep it Markdown-flavored plain text (headings, bullet lists) so it's easy for both LLMs and humans to read.
- Optional extra: a desktop icon "agents.txt" that opens the file in a Notepad-style window, so it also works as an in-theme easter egg.

## 2. A reliable way to update the portfolio

**Problem:** Content was hardcoded across many components (About, Projects, Contacts, Terminal, LeetCode), often duplicated. One update meant hunting through 500-line files.

**Step 1 ✅ Done: single source of truth.** Everything about me now lives in `src/config/profile.ts`. The update flow is:
1. Edit `profile.ts` (from your PC, or straight on github.com, even from a phone). Blog posts are files in `content/blog`
2. Bump `lastUpdated`
3. Commit & push, and the host (e.g. Vercel connected to the GitHub repo) redeploys automatically

Resume: replace `public/files/resume.pdf` and push.

**Possible next steps (only if editing a file stops being enough):**
- Make more content update itself: projects could come from GitHub repos tagged with a `portfolio` topic, so a new project appears just by tagging the repo. LeetCode and GitHub activity are already live.
- A Git-based CMS (Decap CMS / TinaCMS) to get an `/admin` page with forms that commit to `profile.ts` (or a JSON file) for you, with no database needed.
- A "Last updated" line shown in the UI (e.g. on the Start menu) so stale content is easy to spot.
