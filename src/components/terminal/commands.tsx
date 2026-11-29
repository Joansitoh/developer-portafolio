import type { ReactNode } from "react";
import { log, profile, sections, stack } from "../../content/profile";
import { lockScroll, scrollToId } from "../../lib/smooth";
import { store } from "../../lib/store";
import { accents, isAccent } from "../../lib/themes";
import { absolute, completeFile, completePath, findIn, isDir, list, openSlugs, resolve, lookup, stat, target, urlOf, type Completable, type Entry, type File } from "./fs";

export interface Ctx {
  print: (...lines: ReactNode[]) => void;
  clear: () => void;
  close: () => void;
  history: string[];
  /** Working directory as segments under ~ ([] is ~). */
  cwd: string[];
  setCwd: (segs: string[]) => void;
}

interface Command extends Completable {
  desc: string;
  usage?: string;
  run: (args: string[], ctx: Ctx) => void | Promise<void>;
}

export const LOGO = profile.banner;

export const uptime = () => `${new Date().getFullYear() - profile.since} years`;

const A = ({ children }: { children: ReactNode }) => <span className="text-accent">{children}</span>;
const D = ({ children }: { children: ReactNode }) => <span className="text-dim">{children}</span>;
const Err = ({ children }: { children: ReactNode }) => <span className="text-[var(--danger)]">{children}</span>;
const Link = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">
    {children}
  </a>
);
const kv = (k: string, v: ReactNode) => (
  <span>
    <A>{k.padEnd(8, " ")}</A>
    {v}
  </span>
);

const sectionIds = sections.map((s) => s.id as string);
const fixed = (opts: string[]) => (word: string) => opts.filter((o) => o.startsWith(word));
const lsFlags = ["-l", "-a", "-la", "-al"];

const go = (id: string, ctx: Ctx) => {
  ctx.print(<D>→ scrolling to the {id} section</D>);
  setTimeout(() => {
    ctx.close();
    lockScroll(false); // the terminal only unlocks after React re-renders; Lenis ignores scrollTo while stopped
    scrollToId(id);
  }, 280);
};

const row = (e: Entry) => (
  <span>
    <D>
      {e.kind === "dir" ? "drwxr-xr-x" : "-rw-r--r--"} {e.year ?? "    "}{" "}
    </D>
    <A>{(e.name + (e.kind === "dir" ? "/" : "")).padEnd(22, " ")} </A>
    <D>{e.desc}</D>
  </span>
);

function show(f: File, ctx: Ctx) {
  const b = f.body;
  if (b.type === "about") return commands.about.run([], ctx);
  if (b.type === "contact") return commands.contact.run([], ctx);
  if (b.type === "stack") return commands.stack.run([], ctx);
  if (b.type === "project") {
    const p = b.project;
    ctx.print(<A># {p.name}</A>, <D>{p.tagline}</D>, p.description, kv("year", p.year), kv("stack", p.stack.join(" · ")));
    if (p.repo) ctx.print(kv("repo", <Link href={p.repo}>{p.repo}</Link>));
    if (p.live) ctx.print(kv("live", <Link href={p.live}>{p.live}</Link>));
    return;
  }
  const a = b.entry;
  ctx.print(<A># {a.name}</A>, a.description, kv("year", a.year), kv("lang", a.lang), kv("link", a.url ? <Link href={a.url}>{a.url}</Link> : <D>private repository</D>));
}

export const commands: Record<string, Command> = {
  help: {
    desc: "list available commands",
    run: (_, { print }) => {
      print(<D>available commands — Tab completes, → accepts the grey suggestion, ↑/↓ walks history</D>);
      Object.entries(commands)
        .filter(([, c]) => !c.hidden)
        .forEach(([name, c]) =>
          print(
            <span>
              <A>{(c.usage ?? name).padEnd(24, " ")}</A>
              <D>{c.desc}</D>
            </span>,
          ),
        );
    },
  },
  goto: {
    desc: `scroll the page to a section and close the terminal (${sectionIds.join(", ")})`,
    usage: "goto <section>",
    complete: fixed(sectionIds),
    run: (args, ctx) => {
      const id = args[0];
      if (id && sectionIds.includes(id)) return go(id, ctx);
      if (id) ctx.print(<Err>goto: no such section: {id}</Err>);
      ctx.print(<D>sections: {sectionIds.join(" · ")} — usage: goto &lt;section&gt;</D>);
    },
  },
  ls: {
    desc: "list a directory (default: the current one)",
    usage: "ls [path]",
    complete: (w, cwd) => completePath(w, cwd),
    run: (args, { print, cwd }) => {
      const path = args.filter((a) => !lsFlags.includes(a))[0] ?? ".";
      const e = stat(cwd, path);
      if (!e) return print(<Err>ls: cannot access '{path}': No such file or directory</Err>);
      list(e).forEach((c) => print(row(c)));
      if (e.kind === "dir" && e.children.some((c) => c.kind === "file" && urlOf(c) !== undefined)) {
        const here = resolve(cwd, path)?.join("/") === cwd.join("/");
        print(<D>tip: cat {here ? "" : path.replace(/\/?$/, "/")}&lt;file&gt; to read one · open &lt;name&gt; to visit it</D>);
      }
    },
  },
  cd: {
    desc: "change directory (try cd projects, cd ..)",
    usage: "cd [dir]",
    complete: (w, cwd) => completePath(w, cwd, isDir),
    run: (args, { print, setCwd, cwd }) => {
      const path = args[0] ?? "~";
      const segs = resolve(cwd, path);
      const e = segs && lookup(segs);
      if (!segs || !e) {
        const hint = sectionIds.includes(path) ? ` (to jump to a page section use: goto ${path})` : "";
        return print(<Err>cd: no such file or directory: {path}{hint}</Err>);
      }
      if (e.kind !== "dir") return print(<Err>cd: not a directory: {path}</Err>);
      setCwd(segs);
    },
  },
  pwd: { desc: "print the current directory", run: (_, { print, cwd }) => print(absolute(cwd)) },
  cat: {
    desc: "print a file (try cat about.md)",
    usage: "cat <file>…",
    complete: completeFile,
    run: (args, ctx) => {
      if (!args.length) return ctx.print(<D>usage: cat &lt;file&gt; — ls shows what is here</D>);
      for (const path of args) {
        const e = stat(ctx.cwd, path);
        if (!e) ctx.print(<Err>cat: {path}: No such file or directory</Err>);
        else if (e.kind === "dir") ctx.print(<Err>cat: {path}: Is a directory</Err>);
        else show(e, ctx);
      }
    },
  },
  open: {
    desc: "open a project in a new tab (open <name> or a path)",
    usage: "open <project>",
    complete: (w, cwd) => [...completePath(w, cwd, (e) => e.kind === "dir" || urlOf(e) !== undefined), ...(w.includes("/") ? [] : fixed(openSlugs())(w))],
    run: (args, { print, cwd }) => {
      const arg = args[0];
      if (!arg) return print(<D>usage: open &lt;project&gt; — ls projects / ls archive list them</D>);
      const f = target(cwd, arg);
      if (!f) return print(<Err>open: '{arg}' is not a project — try ls projects or ls archive</Err>);
      const url = urlOf(f);
      if (!url) return print(<Err>open: '{arg}' is a private repository, nothing to open</Err>);
      print(<D>opening {url} …</D>);
      window.open(url, "_blank", "noopener");
    },
  },
  whoami: {
    desc: "who is this guy",
    run: (_, { print }) => {
      print(
        <span>
          <A>{profile.name}</A> <D>(@{profile.handle})</D> — {profile.roles[0]} from {profile.location}
        </span>,
        <D>{profile.pitch.replace(/\*/g, "")}</D>,
      );
    },
  },
  about: {
    desc: "a few lines about me",
    hidden: true,
    run: (_, { print }) => profile.about.forEach((p) => print(p)),
  },
  stack: {
    desc: "tools I build with",
    run: (_, { print }) =>
      stack.forEach((s) =>
        print(
          <span>
            <A>{(s.dir + "/").padEnd(12, " ")}</A>
            {s.items.map((item, i) => (
              <span key={item}>
                {i > 0 && " · "}
                {s.links?.[item] ? <Link href={s.links[item]}>{item}</Link> : item}
              </span>
            ))}
          </span>,
        ),
      ),
  },
  git: {
    desc: "git log of my career",
    usage: "git log",
    complete: fixed(["log"]),
    run: (args, { print }) => {
      if (args[0] !== "log") return print(<D>usage: git log</D>);
      log.forEach((l) =>
        print(
          <span>
            <span className="text-[var(--warn)]">* {l.date}</span> <A>{l.type}{l.scope ? `(${l.scope})` : ""}:</A> {l.message}
          </span>,
        ),
      );
    },
  },
  neofetch: {
    desc: "system info, the dev way",
    run: (_, { print }) => {
      print(<pre className="text-accent leading-tight">{LOGO}</pre>);
      profile.neofetch.forEach(([k, v]) =>
        print(
          <span>
            <A>{k.padEnd(8, " ")}</A> {k === "uptime" ? uptime() : v}
          </span>,
        ),
      );
    },
  },
  contact: {
    desc: "how to reach me",
    run: (_, { print }) => {
      print(
        <span>
          <A>{"mail".padEnd(10, " ")}</A>
          <Link href={`mailto:${profile.email}`}>{profile.email}</Link>
        </span>,
      );
      profile.socials.forEach((s) =>
        print(
          <span>
            <A>{s.label.padEnd(10, " ")}</A>
            <Link href={s.url}>{s.handle}</Link>
          </span>,
        ),
      );
    },
  },
  theme: {
    desc: "change the accent colour",
    usage: "theme <name>",
    complete: fixed(Object.keys(accents)),
    run: (args, { print }) => {
      const name = args[0];
      // own-key check: isAccent uses `in`, which also accepts "toString" & co.
      if (!name || !Object.hasOwn(accents, name) || !isAccent(name)) {
        if (name) print(<Err>theme: unknown theme '{name}'</Err>);
        print(<D>themes: {Object.keys(accents).join(" · ")} — current: {store.get().accent}</D>);
        return;
      }
      store.set({ accent: name });
      print(<span>accent set to <A>{name}</A></span>);
    },
  },
  crt: {
    desc: "toggle scanlines & grain",
    usage: "crt [on|off]",
    complete: fixed(["on", "off"]),
    run: (args, { print }) => {
      if (args[0] && args[0] !== "on" && args[0] !== "off") return print(<D>usage: crt [on|off]</D>);
      const next = args[0] ? args[0] === "on" : !store.get().crt;
      store.set({ crt: next });
      print(<D>crt effects {next ? "on" : "off"}</D>);
    },
  },
  perf: {
    desc: "rendering quality",
    usage: "perf [auto|lite|full]",
    complete: fixed(["auto", "lite", "full"]),
    run: (args, { print }) => {
      const mode = args[0];
      if (mode !== "auto" && mode !== "lite" && mode !== "full") {
        const s = store.get();
        return print(<D>perf: {s.perf} — currently {s.lite ? "lite" : "full"} rendering. usage: perf auto|lite|full</D>);
      }
      store.set({ perf: mode, lite: mode === "lite" });
      print(<D>perf set to {mode}{mode === "full" ? " — reload for full shader resolution" : ""}</D>);
    },
  },
  history: {
    desc: "commands you ran",
    run: (_, { print, history }) => history.forEach((h, i) => print(<D>{String(i + 1).padStart(4, " ")}  {h}</D>)),
  },
  date: { desc: `local time in ${profile.location.split(",")[0]}`, run: (_, { print }) => print(new Date().toLocaleString("en-GB", { timeZone: profile.timezone, dateStyle: "full", timeStyle: "medium" })) },
  echo: { desc: "print text", usage: "echo <text>", run: (args, { print }) => print(args.join(" ")) },
  clear: { desc: "clear the screen", run: (_, { clear }) => clear() },
  exit: { desc: "close the terminal", run: (_, { close }) => close() },
  uname: { desc: "", hidden: true, run: (_, { print }) => print(`${profile.os} 2.0.0 react19-gsap3 webgl2 x86_64 caffeine`) },
  sudo: { desc: "", hidden: true, run: (_, { print }) => print(<span className="text-[var(--danger)]">{profile.handle} is not in the sudoers file. This incident will be reported.</span>) },
  rm: { desc: "", hidden: true, run: (_, { print }) => print(<D>nice try. the portfolio is immutable — like a good container.</D>) },
  vim: { desc: "", hidden: true, run: (_, { print }) => print(<D>you'd never get out. type exit instead.</D>) },
  coffee: { desc: "", hidden: true, run: (_, { print }) => print(<A>☕ brewing… done. productivity +12%</A>) },
  hire: { desc: "", hidden: true, run: (_, ctx) => go("contact", ctx) },
};

// handy aliases
const alias = (name: string, to: string) => (commands[name] = { ...commands[to], hidden: true });
alias("emacs", "vim");
alias("nano", "vim");
alias("man", "help");

export const find = (name: string) => findIn(commands, name);
