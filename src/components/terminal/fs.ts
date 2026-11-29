import { archive, profile, projects, type ArchiveEntry, type Project } from "../../content/profile";

/** Virtual filesystem behind the terminal. Paths are segment arrays relative to ~ ([] is ~). Pure: no DOM, no React. */

export interface File {
  kind: "file";
  name: string;
  desc: string;
  year?: number;
  /** What `cat` prints. */
  body: { type: "about" } | { type: "contact" } | { type: "stack" } | { type: "project"; project: Project } | { type: "archive"; entry: ArchiveEntry };
}
export interface Dir {
  kind: "dir";
  name: string;
  desc: string;
  year?: number;
  children: Entry[];
}
export type Entry = File | Dir;

export const HOME = `/home/${profile.handle}`;

const file = (name: string, desc: string, body: File["body"], year?: number): File => ({ kind: "file", name, desc, body, year });

export const root: Dir = {
  kind: "dir",
  name: "~",
  desc: "",
  children: [
    file("about.md", "a few lines about me", { type: "about" }),
    file("contact.txt", "email and socials", { type: "contact" }),
    file("stack.json", "tools I build with", { type: "stack" }),
    { kind: "dir", name: "projects", desc: "featured work", children: projects.map((p) => file(`${p.slug}.md`, p.tagline, { type: "project", project: p }, p.year)) },
    { kind: "dir", name: "archive", desc: "older and smaller work", children: archive.map((a) => file(`${a.slug}.md`, a.description, { type: "archive", entry: a }, a.year)) },
  ],
};

const homeSegs = HOME.split("/").filter(Boolean);
const normalize = (base: string[], path: string) =>
  path.split("/").reduce((acc, s) => (s === ".." ? acc.slice(0, -1) : s && s !== "." ? [...acc, s] : acc), base);

/** Path → segments under ~. Going above ~ (`..`, `/`, `/home`) clamps to ~; other absolute paths are null. */
export function resolve(cwd: string[], path: string): string[] | null {
  if (path === "~" || path.startsWith("~/")) return normalize([], path.slice(1));
  if (!path.startsWith("/")) return normalize(cwd, path);
  const abs = normalize([], path);
  if (homeSegs.every((s, i) => abs[i] === s)) return abs.slice(homeSegs.length);
  return abs.length < homeSegs.length && abs.every((s, i) => homeSegs[i] === s) ? [] : null;
}

export function lookup(segs: string[]): Entry | undefined {
  let e: Entry | undefined = root;
  for (const s of segs) e = e?.kind === "dir" ? e.children.find((c) => c.name === s) : undefined;
  return e;
}

export const stat = (cwd: string[], path: string) => {
  const segs = resolve(cwd, path);
  return segs ? lookup(segs) : undefined;
};

/** `~/projects` (prompt) and `/home/<handle>/projects` (pwd). */
export const tilde = (segs: string[]) => "~" + segs.map((s) => "/" + s).join("");
export const absolute = (segs: string[]) => HOME + segs.map((s) => "/" + s).join("");

/** `ls` rows: a dir's children with dirs first (original order kept inside each group), or the file itself. */
export const list = (e: Entry): Entry[] => (e.kind === "file" ? [e] : [...e.children].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "dir" ? -1 : 1)));

export const urlOf = (f: File) => (f.body.type === "project" ? (f.body.project.live ?? f.body.project.repo) : f.body.type === "archive" ? f.body.entry.url : undefined);

/** `open` target: a path to a project/archive file, or the bare slug (`open tidepool`) from anywhere. */
export function target(cwd: string[], arg: string): File | undefined {
  const e = stat(cwd, arg);
  if (e?.kind === "file" && e.body.type !== "about" && e.body.type !== "contact" && e.body.type !== "stack") return e;
  const name = arg.replace(/\.md$/, "") + ".md";
  for (const dir of ["projects", "archive"]) {
    const f = lookup([dir, name]);
    if (f?.kind === "file") return f;
  }
}

export const isDir = (e: Entry) => e.kind === "dir";
export const openSlugs = () => [...projects.filter((p) => p.live ?? p.repo), ...archive.filter((a) => a.url)].map((x) => x.slug);

/** Entries of the directory being typed in `word` that start with its last segment; dirs end in "/". */
export function completePath(word: string, cwd: string[], keep: (e: Entry) => boolean = () => true): string[] {
  const cut = word.lastIndexOf("/") + 1;
  const dirPart = word.slice(0, cut);
  const base = word.slice(cut);
  if (dirPart.startsWith("/") && !dirPart.startsWith(HOME + "/")) return [];
  const dir = stat(cwd, dirPart || ".");
  if (dir?.kind !== "dir") return [];
  return dir.children.filter((c) => c.name.startsWith(base) && keep(c)).map((c) => dirPart + c.name + (c.kind === "dir" ? "/" : ""));
}

/** `cat` completion: matching files; dirs only when no file matches, so `cat a` → about.md but `cat pr` → projects/. */
export function completeFile(word: string, cwd: string[]): string[] {
  const files = completePath(word, cwd, (e) => e.kind === "file");
  return files.length ? files : completePath(word, cwd, isDir);
}

/* ---- Tab / ghost-suggestion matcher, shared so the two always agree ---- */

export interface Completable {
  hidden?: boolean;
  /** Candidates for an argument being typed (full replacement words; dirs end in "/"). */
  complete?: (word: string, cwd: string[]) => string[];
}
type Registry = Record<string, Completable>;

/** Own-property lookup, so "constructor" or "toString" are not commands. */
export const findIn = <T>(r: Record<string, T>, name: string): T | undefined => (Object.hasOwn(r, name) ? r[name] : undefined);

function context(input: string, cwd: string[], cmds: Registry) {
  const parts = input.split(/\s+/);
  const word = parts[parts.length - 1];
  const head = input.slice(0, input.length - word.length);
  const hits = /^\s/.test(input)
    ? []
    : parts.length === 1
      ? Object.keys(cmds).filter((c) => !cmds[c].hidden && c.startsWith(word))
      : (findIn(cmds, parts[0].toLowerCase())?.complete?.(word, cwd) ?? []);
  return { head, word, hits };
}

/** Matches for Tab's list, shown as basenames like zsh (`tidepool.md`, `projects/`). */
export const candidates = (input: string, cwd: string[], cmds: Registry) =>
  context(input, cwd, cmds).hits.map((h) => h.slice(h.lastIndexOf("/", h.length - 2) + 1));

/** Tab: a unique match completes (dirs keep "/" and no space); several extend to their common prefix. */
export function complete(input: string, cwd: string[], cmds: Registry): string {
  const { head, word, hits } = context(input, cwd, cmds);
  if (hits.length === 1) return head + hits[0] + (hits[0].endsWith("/") ? "" : " ");
  const common = hits.reduce((p, h) => {
    while (!h.startsWith(p)) p = p.slice(0, -1);
    return p;
  }, hits[0] ?? "");
  return common.length > word.length ? head + common : input;
}

/** A history line that would still work here: known command, every non-flag argument one it offers. */
function valid(line: string, cwd: string[], cmds: Registry) {
  const [name, ...args] = line.split(/\s+/);
  const cmd = findIn(cmds, name.toLowerCase());
  if (!cmd) return false;
  if (!cmd.complete) return true;
  return args.every((a) => {
    if (a.startsWith("-")) return true;
    const hits = cmd.complete!(a, cwd);
    return hits.includes(a) || hits.includes(a + "/");
  });
}

/** Ghost text: the newest still-valid history line, else the unique Tab completion (so → and Tab agree). */
export function suggest(input: string, history: string[], cwd: string[], cmds: Registry): string {
  if (!input.trim()) return "";
  const past = history.findLast((h) => h.startsWith(input) && h !== input && valid(h, cwd, cmds));
  if (past) return past;
  const { head, word, hits } = context(input, cwd, cmds);
  return hits.length === 1 && hits[0] !== word ? head + hits[0] : "";
}
