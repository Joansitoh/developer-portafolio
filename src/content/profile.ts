/**
 * Everything the portfolio says lives in this file.
 * Edit it and the whole site (sections, terminal commands, status bar…) follows.
 */

export type Lang =
  | "rust"
  | "js"
  | "ts"
  | "bash"
  | "java"
  | "python"
  | "kotlin"
  | "qml"
  | "conf";

export interface Project {
  /** Folder-style id, used by the terminal (`open tidepool`). */
  slug: string;
  name: string;
  tagline: string;
  description: string;
  year: number;
  stack: string[];
  repo?: string;
  live?: string;
  /** A real excerpt from the repo, shown in the card's editor pane. */
  snippet: { file: string; lang: Lang; code: string };
}

export interface ArchiveEntry {
  slug: string;
  name: string;
  year: number;
  lang: string;
  description: string;
  /** Omit for private repos: the row renders without a link. */
  url?: string;
}

export interface LogEntry {
  date: string;
  branch: "main" | "minecraft" | "sysadmin" | "web" | "systems" | "backend";
  type: "init" | "feat" | "chore" | "release" | "refactor";
  scope?: string;
  message: string;
  body: string;
  tags?: string[];
}

const GH = "https://github.com/your-username";

/**
 * Everything the portfolio says lives in this file. This copy is a TEMPLATE filled with made-up
 * data (a fictional developer, fictional projects): replace every value with your own.
 */
export const profile = {
  name: "Alex",
  handle: "alexrivera",
  /** Short name used in prompts: `alex@lis:~$`, `ssh hello@alex`. */
  short: "alex",
  /** Host label for prompts, status bar clock, boot log. */
  host: "lis",
  /** Name of the fake OS in the boot log and terminal. */
  os: "AlexOS",
  bios: "ALEX-BIOS",
  /** Shown in the browser console. */
  site: "alex.dev",
  repo: "github.com/Joansitoh/developer-portafolio",
  /** Terminal banner, 3 rows of half-block characters. */
  banner: [
    "▄▀▀▀▄  █      █▀▀▀▀  ▀▄ ▄▀      █▀▀▄   █▀▀▀▀  █   █",
    "█▀▀▀█  █      █▀▀▀     █        █   █  █▀▀▀   ▀▄ ▄▀",
    "▀   ▀  ▀▀▀▀▀  ▀▀▀▀▀  ▄▀ ▀▄  ▀▀  ▀▀▀▀   ▀▀▀▀▀    ▀",
  ].join("\n"),
  /** Logo next to the neofetch card in About (6 rows). */
  mark: `    ▄▄▄▄▄
   ▄█▀ ▀█▄
  ▄█▀   ▀█▄
  ███████████
  ██▀▀▀▀▀▀▀██
  ██       ██`,
  location: "Lisbon, PT",
  timezone: "Europe/Lisbon",
  /** Shown in the hero meta block. */
  coords: "38.72°N 9.14°W",
  focus: "web · cli · tooling",
  since: 2016,
  available: true,
  availability: "open to new projects",
  roles: [
    "full-stack developer",
    "tooling nerd",
    "backend engineer",
    "open-source maintainer",
    "rust curious",
  ],
  /** Short pitch under the hero name. Words wrapped in *asterisks* render in serif italic. */
  pitch:
    "I build software that *just works* — small CLIs, sharp web apps and the boring infrastructure underneath them.",
  about: [
    "I started in 2016 hacking on side projects after work: a bot here, a browser extension there. This is placeholder text, so tell your own story in a few honest sentences.",
    "Since then I've shipped web apps, command-line tools and a handful of open-source libraries. Swap this paragraph for the work you're proudest of and the stack you actually reach for.",
    "I like small, sharp tools, interfaces that feel instant, and automating anything I have to do twice.",
  ],
  email: "hello@example.com",
  socials: [
    { label: "github", handle: "@your-username", url: GH },
    { label: "linkedin", handle: "in/your-name", url: "https://www.linkedin.com/in/your-name" },
    { label: "x", handle: "@your-handle", url: "https://twitter.com/your-handle" },
  ],
  neofetch: [
    ["host", "lisbon, pt"],
    ["uptime", ""], // computed from `since`
    ["shell", "zsh / bash"],
    ["editor", "neovim + vscode"],
    ["langs", "ts · go · rust · python"],
    ["web", "react · vue · tailwind · node"],
    ["infra", "linux · nginx · docker · postgres"],
    ["status", "shipping"],
  ] as [string, string][],
} as const;

export const projects: Project[] = [
  {
    slug: "tidepool",
    name: "Tidepool",
    tagline: "A log shipper that never drops a line",
    description:
      "Tails files and containers, batches lines and ships them to any HTTP sink with back-pressure and an on-disk buffer. Example project: replace it with something you built.",
    year: 2026,
    stack: ["Rust", "Tokio", "Docker", "CI"],
    repo: `${GH}/tidepool`,
    snippet: {
      file: "src/shipper.rs",
      lang: "rust",
      code: `pub async fn run(mut rx: Receiver<Line>, sink: impl Sink) -> Result<()> {
    let mut batch = Vec::with_capacity(BATCH);
    let mut tick = interval(FLUSH_EVERY);

    loop {
        select! {
            Some(line) = rx.recv() => {
                batch.push(line);
                if batch.len() >= BATCH { flush(&mut batch, &sink).await?; }
            }
            _ = tick.tick() => flush(&mut batch, &sink).await?,
            else => break,
        }
    }
    flush(&mut batch, &sink).await
}`,
    },
  },
  {
    slug: "paperplane",
    name: "Paperplane",
    tagline: "Type-safe email templates",
    description:
      "Write transactional emails as typed components, preview them in the browser and get plain-text and inlined-CSS output for free. Example project with made-up details.",
    year: 2025,
    stack: ["TypeScript", "React", "Vite", "Vitest"],
    repo: `${GH}/paperplane`,
    live: "https://example.com/paperplane",
    snippet: {
      file: "src/render.ts",
      lang: "ts",
      code: `export async function render<P>(tpl: Template<P>, props: P): Promise<Rendered> {
  const html = renderToStaticMarkup(createElement(tpl.component, props));
  const inlined = await inlineCss(html, tpl.styles);

  return {
    subject: tpl.subject(props),
    html: inlined,
    text: htmlToText(inlined, { wordwrap: 78 }),
  };
}`,
    },
  },
  {
    slug: "beacon",
    name: "Beacon",
    tagline: "Self-hosted uptime monitor",
    description:
      "Checks HTTP, TCP and cron heartbeats every few seconds, keeps a month of history in SQLite and pings you on Telegram or email. Example project, not a real product.",
    year: 2024,
    stack: ["Python", "FastAPI", "SQLite", "HTMX"],
    repo: `${GH}/beacon`,
    live: "https://example.com/beacon",
    snippet: {
      file: "beacon/checks.py",
      lang: "python",
      code: `async def check_http(target: Target) -> Result:
    started = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=target.timeout) as client:
            resp = await client.get(target.url)
        ok = resp.status_code == target.expect
        detail = f"{resp.status_code}"
    except httpx.HTTPError as exc:
        ok, detail = False, type(exc).__name__
    ms = round((time.perf_counter() - started) * 1000)
    return Result(target.id, ok, ms, detail)`,
    },
  },
  {
    slug: "northstar-ui",
    name: "Northstar UI",
    tagline: "A tiny React component kit",
    description:
      "Twelve accessible, unstyled-by-default components with a Tailwind preset: dialogs, comboboxes, toasts. Placeholder entry to show a project with a live demo.",
    year: 2023,
    stack: ["React", "Tailwind", "Radix", "Storybook"],
    repo: `${GH}/northstar-ui`,
    live: "https://example.com/northstar",
    snippet: {
      file: "src/toast.tsx",
      lang: "ts",
      code: `export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list, { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), t.ttl ?? 4000);
  }, []);

  return { toasts, push };
}`,
    },
  },
  {
    slug: "dotsync",
    name: "dotsync",
    tagline: "Dotfiles that follow you around",
    description:
      "One command to link, back up and sync dotfiles across machines, with per-host overrides. A shell project to show a different language in the editor pane.",
    year: 2022,
    stack: ["Bash", "Git", "Linux"],
    repo: `${GH}/dotsync`,
    snippet: {
      file: "dotsync",
      lang: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail

REPO="\${DOTSYNC_REPO:-$HOME/.dotfiles}"
HOST="$(hostname -s)"

link() {
  local src="$1" dst="$2"
  [ -e "$dst" ] && [ ! -L "$dst" ] && mv "$dst" "$dst.bak"
  mkdir -p "$(dirname "$dst")"
  ln -sfn "$src" "$dst"
  echo "  linked $dst"
}

for f in "$REPO"/common/.* "$REPO/$HOST"/.*; do
  [ -f "$f" ] && link "$f" "$HOME/$(basename "$f")"
done`,
    },
  },
];

export const archive: ArchiveEntry[] = [
  { slug: "quillnote", name: "quillnote", year: 2025, lang: "TS", description: "Markdown notes that live in your browser and sync through a gist.", url: `${GH}/quillnote` },
  { slug: "pixel-picker", name: "pixel-picker", year: 2025, lang: "Rust", description: "Screen colour picker for Linux with palette export.", url: `${GH}/pixel-picker` },
  { slug: "shorty", name: "shorty", year: 2024, lang: "Go", description: "Self-hosted URL shortener in a single static binary.", url: `${GH}/shorty` },
  { slug: "cronwatch", name: "cronwatch", year: 2024, lang: "Python", description: "Wraps any cron job and reports failures to a webhook.", url: `${GH}/cronwatch` },
  { slug: "client-portal", name: "client-portal", year: 2024, lang: "Vue", description: "Invoice and file portal for a freelance client. Private repo.", url: undefined },
  { slug: "tabtamer", name: "tabtamer", year: 2023, lang: "JS", description: "Browser extension that parks tabs you haven't touched in a while.", url: `${GH}/tabtamer` },
  { slug: "mini-orm", name: "mini-orm", year: 2023, lang: "TS", description: "A 300-line typed query builder, mostly as an exercise.", url: `${GH}/mini-orm` },
  { slug: "gh-stats", name: "gh-stats", year: 2022, lang: "Node", description: "CLI that prints your GitHub activity as a terminal heatmap.", url: `${GH}/gh-stats` },
  { slug: "recipe-box", name: "recipe-box", year: 2021, lang: "React", description: "Weekend project: recipes, shopping lists and a cooking timer.", url: `${GH}/recipe-box` },
  { slug: "chat-relay", name: "chat-relay", year: 2020, lang: "Node", description: "Bridges a Discord channel and an IRC room.", url: `${GH}/chat-relay` },
  { slug: "first-bot", name: "first-bot", year: 2016, lang: "JS", description: "My first Discord bot. Embarrassing, kept for posterity.", url: `${GH}/first-bot` },
];

/** Live demo sites. Replace with your own, or delete the "demos" directory below. */
export const demos = {
  dashboard: "https://example.com/demo/dashboard/",
  movies: "https://example.com/demo/movies/",
};

/** `links`: items that open a URL instead of just naming a tool. */
export const stack: { dir: string; note: string; items: string[]; links?: Record<string, string> }[] = [
  { dir: "languages", note: "daily drivers first", items: ["TypeScript", "Go", "Rust", "Python", "JavaScript", "Bash", "SQL"] },
  { dir: "frontend", note: "interfaces that feel instant", items: ["React", "Vue", "Tailwind", "GSAP", "Vite"] },
  { dir: "backend", note: "boring, reliable, fast", items: ["Node", "FastAPI", "PostgreSQL", "SQLite", "Redis"] },
  { dir: "infra", note: "where it actually runs", items: ["Linux", "Nginx", "Docker", "Caddy", "GitHub Actions"] },
  { dir: "platforms", note: "odd places I ship to", items: ["Browser extensions", "CLI tools", "Electron"] },
  { dir: "automation", note: "agents and flows doing the boring part", items: ["n8n", "Claude Code", "Playwright"] },
  {
    dir: "demos",
    note: "live, go poke them",
    items: ["metrics-dashboard", "movie-landing"],
    links: { "metrics-dashboard": demos.dashboard, "movie-landing": demos.movies },
  },
];

export const log: LogEntry[] = [
  {
    date: "2026",
    branch: "systems",
    type: "release",
    scope: "systems",
    message: "rust and the terminal",
    body: "Tidepool, a log shipper in Rust, plus a pile of small CLI tools I actually use every day.",
    tags: ["HEAD -> main", "v2.0"],
  },
  {
    date: "2025",
    branch: "web",
    type: "feat",
    scope: "web",
    message: "typed everything",
    body: "Paperplane, typed email templates, and a move to TypeScript across every project.",
  },
  {
    date: "2024",
    branch: "web",
    type: "feat",
    scope: "web",
    message: "self-hosted and proud",
    body: "Beacon uptime monitor, a URL shortener and the first version of this portfolio.",
    tags: ["v1.0"],
  },
  {
    date: "2022",
    branch: "sysadmin",
    type: "feat",
    scope: "linux",
    message: "own the servers too",
    body: "Running my own Linux boxes with Nginx and Docker, and the dotfiles tooling that came with it.",
  },
  {
    date: "2019",
    branch: "backend",
    type: "feat",
    scope: "backend",
    message: "first real clients",
    body: "Freelance backends and dashboards for small teams. Rename this branch to whatever fits your story.",
  },
  {
    date: "2016",
    branch: "main",
    type: "init",
    message: "hello, world",
    body: "First commits. A Discord bot, a lot of stack traces and no idea what I was doing.",
  },
];

/** Window list for the status bar / navigation. Order = page order. */
export const sections = [
  { id: "home", label: "home", cmd: "whoami" },
  { id: "about", label: "about", cmd: "cat about.md" },
  { id: "work", label: "work", cmd: "ls ~/projects" },
  { id: "stack", label: "stack", cmd: "tree ~/stack" },
  { id: "log", label: "log", cmd: "git log --graph" },
  { id: "contact", label: "contact", cmd: `ssh hello@${profile.short}` },
] as const;

export type SectionId = (typeof sections)[number]["id"];
