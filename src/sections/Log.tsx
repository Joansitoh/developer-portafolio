import { useId, useLayoutEffect, useRef, useState } from "react";
import SectionHeader from "../components/SectionHeader";
import { log, type LogEntry } from "../content/profile";
import { gsap, ScrollTrigger, useGSAP } from "../lib/gsap";
import { prefersReducedMotion } from "../hooks/useReducedMotion";

const LANE_MAIN = 14;
const LANE_SIDE = 42;
const NODE_Y = 30;

const laneColor: Record<LogEntry["branch"], string> = {
  main: "var(--accent)",
  systems: "var(--accent)",
  web: "#c792ea",
  sysadmin: "#4de3ff",
  minecraft: "#ffbd2e",
  backend: "#ffbd2e",
};

/** Stable fake short-hash, derived from the commit message. */
function shortHash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}

function Row({ entry, last }: { entry: LogEntry; last: boolean }) {
  const ref = useRef<HTMLLIElement>(null);
  const [h, setH] = useState(200);
  const clipId = useId();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setH(el.offsetHeight);
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const side = entry.branch !== "main" && entry.branch !== "systems";
  const nodeX = side ? LANE_SIDE : LANE_MAIN;
  const color = laneColor[entry.branch];
  const mainPath = `M${LANE_MAIN},0 L${LANE_MAIN},${last ? NODE_Y : h}`;
  const branchPath = side
    ? `M${LANE_MAIN},0 C${LANE_MAIN},${NODE_Y * 0.6} ${LANE_SIDE},${NODE_Y * 0.4} ${LANE_SIDE},${NODE_Y} L${LANE_SIDE},${h * 0.55} C${LANE_SIDE},${h * 0.8} ${LANE_MAIN},${h * 0.75} ${LANE_MAIN},${h}`
    : "";

  return (
    <li ref={ref} data-commit className="relative grid grid-cols-[64px_1fr] pb-14 md:grid-cols-[88px_1fr]">
      <svg className="absolute top-0 left-0 overflow-visible" width="64" height={h} viewBox={`0 0 64 ${h}`} aria-hidden="true">
        <path d={mainPath} stroke="var(--line-2)" strokeWidth="1.5" fill="none" />
        {side && <path d={branchPath} stroke="var(--line-2)" strokeWidth="1.5" fill="none" />}
        <defs>
          {/* revealed top -> bottom by scroll; 9999 = fully drawn when nothing animates it */}
          <clipPath id={clipId}>
            <rect data-clip x="-20" y="0" width="120" height="9999" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path d={mainPath} stroke="var(--accent)" strokeWidth="1.5" fill="none" />
          {side && <path d={branchPath} stroke={color} strokeWidth="1.5" fill="none" />}
        </g>
        <circle data-node cx={nodeX} cy={NODE_Y} r="6" fill="var(--bg)" stroke={color} strokeWidth="1.5" />
        <circle data-node-core cx={nodeX} cy={NODE_Y} r="2.5" fill={color} />
      </svg>
      <div />
      <div data-commit-body className="min-w-0 pt-[18px]">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="text-[var(--warn)]">commit {shortHash(entry.message)}</span>
          {entry.tags?.map((t) => (
            <span key={t} className="rounded-sm border px-1.5 py-px" style={{ borderColor: color, color }}>
              {t}
            </span>
          ))}
          <span className="text-mute">· {entry.branch}</span>
        </p>
        <h3 className="mt-3 flex flex-wrap items-baseline gap-x-4 text-[clamp(1.5rem,3.2vw,2.6rem)] leading-tight font-bold tracking-[-0.035em]">
          <span className="serif text-[0.9em] font-normal" style={{ color }}>
            {entry.date}
          </span>
          <span>
            <span className="text-dim">{entry.type}</span>
            {entry.scope && <span className="text-mute">({entry.scope})</span>}
            <span className="text-dim">: </span>
            {entry.message}
          </span>
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-dim md:text-base">{entry.body}</p>
      </div>
    </li>
  );
}

export default function Log() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const q = gsap.utils.selector(root);
      // The line fills as you scroll: every row is measured live against a reading line at 60 % of
      // the viewport (no cached trigger positions, so pins / fonts / layout shifts can't skew it).
      const rows = q("[data-commit]").map((row) => {
        const s = gsap.utils.selector(row);
        gsap.set(s("[data-node], [data-node-core]"), { scale: 0, transformOrigin: "50% 50%" });
        gsap.set(s("[data-commit-body]"), { autoAlpha: 0.15, x: 20 });
        return { row, clip: row.querySelector<SVGRectElement>("[data-clip]")!, node: s("[data-node]"), core: s("[data-node-core]"), body: s("[data-commit-body]") };
      });
      const clamp = (v: number) => Math.min(1, Math.max(0, v));
      const update = () => {
        const line = window.innerHeight * 0.6;
        for (const r of rows) {
          const b = r.row.getBoundingClientRect();
          // the clip grows down the row exactly as far as the reading line has travelled through it
          r.clip.setAttribute("height", String(clamp((line - b.top) / b.height) * b.height));
          const reached = clamp((line - b.top) / 120); // node + text appear as the line touches the row
          gsap.to([r.node, r.core], { scale: reached, duration: 0.25, ease: "none", overwrite: true });
          gsap.to(r.body, { autoAlpha: 0.15 + 0.85 * reached, x: 20 * (1 - reached), duration: 0.25, ease: "none", overwrite: true });
        }
      };
      ScrollTrigger.create({ trigger: q("[data-log-list]")[0], start: "top bottom", end: "bottom top", onUpdate: update, onRefresh: update });
      update();
    },
    { scope: root },
  );

  return (
    <section id="log" ref={root} className="relative py-28 md:py-40">
      <div className="shell-wrap">
        <SectionHeader index={4} label="log" cmd="git log --graph --oneline" title="A history of *commits*, not job titles." />
        <ol data-log-list className="max-w-4xl">
          {log.map((e, i) => (
            <Row key={e.date + e.message} entry={e} last={i === log.length - 1} />
          ))}
        </ol>
      </div>
    </section>
  );
}
