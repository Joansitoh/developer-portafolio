import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { gsap, useGSAP } from "../../lib/gsap";
import { store, useStore } from "../../lib/store";
import { lockScroll } from "../../lib/smooth";
import { profile } from "../../content/profile";
import { commands, find, LOGO, type Ctx } from "./commands";
import { candidates, complete, suggest, tilde } from "./fs";

interface Line {
  id: number;
  node: ReactNode;
}

let nextId = 0;
const line = (node: ReactNode): Line => ({ id: nextId++, node });

const Prompt = ({ cwd }: { cwd: string[] }) => (
  <span className="shrink-0 select-none">
    <span className="text-accent">{profile.handle}@{profile.host}</span>
    <span className="text-mute">:</span>
    <span className="text-fg">{tilde(cwd)}</span>
    <span className="text-mute">$&nbsp;</span>
  </span>
);

/** The prompt (as it was at `cwd`) plus what was typed, as a scrollback line. */
const echo = (raw: string, cwd: string[]) =>
  line(
    <span className="flex">
      <Prompt cwd={cwd} />
      <span className="text-fg">{raw}</span>
    </span>,
  );

const Hint = ({ children }: { children: ReactNode }) => <span className="text-fg">{children}</span>;

const welcome = (): Line[] => [
  line(<pre className="text-accent leading-tight text-[11px] sm:text-xs">{LOGO}</pre>),
  line(<span className="text-dim">{profile.os} 2.0.0 — interactive shell. Type <Hint>help</Hint> to start, <Hint>Esc</Hint> to close.</span>),
  line(<span className="text-dim">try: <Hint>ls</Hint> · <Hint>cat about.md</Hint> · <Hint>cd projects</Hint> · <Hint>goto contact</Hint></span>),
  line(""),
];

/** Quake-style drop-down shell. Toggle with ` (backtick) or Ctrl/⌘+K. */
export default function Terminal() {
  const open = useStore((s) => s.terminalOpen);
  const [lines, setLines] = useState<Line[]>(welcome);
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number>(-1);
  const [cwd, setCwd] = useState<string[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<Element | null>(null);
  const wasOpen = useRef(false);
  const listed = useRef<string | null>(null); // input whose Tab candidates are already on screen

  const close = useCallback(() => store.set({ terminalOpen: false }), []);

  // ghost text after the caret, accepted with → / End / Tab (or a click on it); hidden while walking history
  const suggestion = cursor < 0 ? suggest(value, history, cwd, commands) : "";
  const rest = suggestion.slice(value.length);
  const accept = () => {
    if (!rest) return;
    setValue(suggestion);
    setCursor(-1);
  };

  // global hotkeys
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input,textarea,[contenteditable]");
      const toggle = (e.key === "`" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k");
      if (toggle) {
        e.preventDefault();
        store.set({ terminalOpen: !store.get().terminalOpen });
      } else if (e.key === "Escape" && store.get().terminalOpen) {
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  // open / close animation
  useGSAP(
    () => {
      const p = panel.current;
      const b = backdrop.current;
      if (!p || !b) return;
      if (open) {
        wasOpen.current = true;
        lastFocus.current = document.activeElement;
        lockScroll(true);
        gsap.set([p, b], { visibility: "visible" });
        gsap.to(b, { opacity: 1, duration: 0.3 });
        gsap.fromTo(p, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.55, ease: "slam" });
        setTimeout(() => input.current?.focus(), 60);
      } else {
        if (!wasOpen.current) return; // initial mount: nothing to close
        wasOpen.current = false;
        lockScroll(false);
        gsap.to(b, { opacity: 0, duration: 0.25 });
        gsap.to(p, {
          clipPath: "inset(0 0 100% 0)",
          duration: 0.4,
          ease: "slam",
          onComplete: () => {
            gsap.set([p, b], { visibility: "hidden" });
          },
        });
        if (lastFocus.current instanceof HTMLElement) lastFocus.current.focus({ preventScroll: true });
      }
    },
    { dependencies: [open] },
  );

  // keep the newest output in view
  useEffect(() => {
    output.current?.scrollTo({ top: output.current.scrollHeight });
  }, [lines]);

  const run = async (raw: string) => {
    const text = raw.trim();
    setLines((l) => [...l, echo(raw, cwd)]);
    if (!text) return;
    const nextHistory = [...history, text];
    setHistory(nextHistory);

    const [name, ...args] = text.split(/\s+/);
    const ctx: Ctx = {
      print: (...nodes) => setLines((l) => [...l, ...nodes.map(line)]),
      clear: () => setLines([]),
      close,
      history: nextHistory,
      cwd,
      setCwd,
    };
    const cmd = find(name.toLowerCase());
    if (!cmd) {
      ctx.print(
        <span>
          <span className="text-[var(--danger)]">zsh: command not found: {name}</span>
          <span className="text-dim"> — type help</span>
        </span>,
      );
      return;
    }
    await cmd.run(args, ctx);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      listed.current = null;
      setCursor(-1);
      run(value);
      setValue("");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const done = complete(value, cwd, commands);
      const opts = candidates(value, cwd, commands);
      if (done !== value) {
        setValue(done);
        setCursor(-1);
      } else if (opts.length > 1) {
        // like zsh: redraw the prompt line, then the options, once per distinct input
        if (listed.current === value) return;
        listed.current = value;
        setLines((l) => [...l, echo(value, cwd), line(<span className="text-dim">{opts.join("   ")}</span>)]);
      } else accept(); // nothing to complete: take the history suggestion, if any
    } else if ((e.key === "ArrowRight" || e.key === "End") && rest && e.currentTarget.selectionStart === value.length) {
      e.preventDefault();
      accept();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const i = cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(i);
      setValue(history[i]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor < 0) return;
      const i = cursor + 1;
      if (i >= history.length) {
        setCursor(-1);
        setValue("");
      } else {
        setCursor(i);
        setValue(history[i]);
      }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      listed.current = null;
      setLines([]);
    }
  };

  return (
    <>
      <div
        ref={backdrop}
        onClick={close}
        className="invisible fixed inset-0 z-[120] bg-black/70 opacity-0"
        aria-hidden="true"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Interactive terminal"
        data-lenis-prevent
        className="invisible fixed inset-x-0 top-0 z-[130] flex h-[min(68vh,640px)] flex-col border-b border-accent/40 bg-bg-2 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)]"
        style={{ clipPath: "inset(0 0 100% 0)" }}
        onClick={() => input.current?.focus()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-dim">
          <div className="flex items-center gap-2">
            <button aria-label="Close terminal" onClick={close} className="h-3 w-3 rounded-full bg-[var(--danger)]" />
            <span className="h-3 w-3 rounded-full bg-[var(--warn)]" />
            <span className="h-3 w-3 rounded-full bg-[var(--ok)]" />
            <span className="ml-3">{profile.handle}@{profile.host}: {tilde(cwd)} — zsh</span>
          </div>
          <span className="hidden sm:inline">
            <span className="kbd">esc</span> close · <span className="kbd">tab</span> complete · <span className="kbd">→</span> accept · <span className="kbd">↑</span> history
          </span>
        </div>
        <div ref={output} className="flex-1 overflow-y-auto px-4 py-3 text-[13px] leading-relaxed sm:px-6 sm:text-sm">
          {lines.map((l) => (
            <div key={l.id} className="min-h-[1.5em] whitespace-pre-wrap break-words">
              {l.node}
            </div>
          ))}
          <label className="flex items-center">
            <Prompt cwd={cwd} />
            <span className="sr-only">Command</span>
            <span className="relative min-w-0 flex-1">
              {rest && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre">
                  <span className="invisible">{value}</span>
                  <span
                    className="pointer-events-auto cursor-pointer text-mute"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      accept();
                    }}
                  >
                    {rest}
                  </span>
                </span>
              )}
              <input
                ref={input}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setCursor(-1); // editing leaves history browsing, so ↑ starts again from the newest entry
                  listed.current = null;
                }}
                onKeyDown={onKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="relative w-full min-w-0 bg-transparent text-fg caret-[var(--accent)] outline-none"
              />
            </span>
          </label>
        </div>
      </div>
    </>
  );
}
