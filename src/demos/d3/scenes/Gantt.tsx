"use client";

import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { motionMs } from "@/lib/motion";

type Lane = "Design" | "Frontend" | "Backend" | "QA";
type Task = {
  id: string;
  name: string;
  lane: Lane;
  startDay: number;
  duration: number;
  color: string;
};

const LANES: Lane[] = ["Design", "Frontend", "Backend", "QA"];
const LANE_COLOR: Record<Lane, string> = {
  Design: "#6366f1",
  Frontend: "#22d3ee",
  Backend: "#f472b6",
  QA: "#f59e0b",
};
const MARGIN = { top: 80, right: 20, bottom: 36, left: 88 };
const INITIAL: Task[] = [
  { id: "ia", name: "IA / wireframes", lane: "Design", startDay: 0, duration: 6, color: LANE_COLOR.Design },
  { id: "ui", name: "UI kit", lane: "Design", startDay: 5, duration: 7, color: LANE_COLOR.Design },
  { id: "shell", name: "App shell", lane: "Frontend", startDay: 4, duration: 10, color: LANE_COLOR.Frontend },
  { id: "charts", name: "Charts", lane: "Frontend", startDay: 12, duration: 10, color: LANE_COLOR.Frontend },
  { id: "api", name: "API", lane: "Backend", startDay: 2, duration: 14, color: LANE_COLOR.Backend },
  { id: "auth", name: "Auth", lane: "Backend", startDay: 8, duration: 10, color: LANE_COLOR.Backend },
  { id: "qa", name: "Regression", lane: "QA", startDay: 16, duration: 10, color: LANE_COLOR.QA },
  { id: "launch", name: "Launch check", lane: "QA", startDay: 24, duration: 6, color: LANE_COLOR.QA },
];

const fmt = d3.timeFormat("%b %d");
const origin = d3.timeDay.floor(new Date());

function day(offset: number) {
  return d3.timeDay.offset(origin, offset);
}

export default function Gantt() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tipTitleRef = useRef<HTMLParagraphElement>(null);
  const tipValueRef = useRef<HTMLParagraphElement>(null);
  const [tasks, setTasks] = useState(INITIAL);
  const [visible, setVisible] = useState<Record<Lane, boolean>>({
    Design: true,
    Frontend: true,
    Backend: true,
    QA: true,
  });
  const [weeks, setWeeks] = useState(6);
  const settingsRef = useRef({ tasks, visible, weeks });
  const drawRef = useRef<(animate: boolean) => void>(() => {});
  useEffect(() => {
    const container = containerRef.current;
    const svgEl = svgRef.current;
    const tooltip = tooltipRef.current;
    const tipTitle = tipTitleRef.current;
    const tipValue = tipValueRef.current;
    if (!container || !svgEl || !tooltip || !tipTitle || !tipValue) return;

    const svg = d3.select(svgEl);
    const todayG = svg.append("g");
    const bars = svg.append("g");
    const gx = svg.append("g");
    const gy = svg.append("g");
    const x = d3.scaleTime();
    const y = d3.scaleBand<string>().padding(0.28);

    const styleAxis = (g: d3.Selection<SVGGElement, unknown, null, undefined>) => {
      g.selectAll("text").attr("fill", "rgba(255,255,255,0.55)").attr("font-size", 11);
      g.selectAll("line").attr("stroke", "rgba(255,255,255,0.12)");
      g.select(".domain").attr("stroke", "rgba(255,255,255,0.15)");
    };

    const hideTooltip = () => {
      tooltip.style.opacity = "0";
    };

    const placeTooltip = (event: PointerEvent) => {
      const bounds = container.getBoundingClientRect();
      const pad = 12;
      const tw = tooltip.offsetWidth;
      const th = tooltip.offsetHeight;
      let left = event.clientX - bounds.left + 16;
      let top = event.clientY - bounds.top + 16;
      if (left + tw > bounds.width - pad) left = event.clientX - bounds.left - tw - 12;
      if (top + th > bounds.height - pad) top = event.clientY - bounds.top - th - 12;
      tooltip.style.left = `${Math.max(pad, left)}px`;
      tooltip.style.top = `${Math.max(pad, top)}px`;
    };

    const draw = (animate: boolean) => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width < 8 || height < 8) return;
      const settings = settingsRef.current;
      const lanes = LANES.filter((lane) => settings.visible[lane]);
      const rows = settings.tasks.filter((task) => settings.visible[task.lane]);
      svg.attr("viewBox", [0, 0, width, height]);
      x.domain([day(0), day(weeksToDays(settings.weeks))]).range([MARGIN.left, width - MARGIN.right]);
      y.domain(lanes.length ? lanes : ["—"]).range([MARGIN.top, height - MARGIN.bottom]);
      const duration = animate ? motionMs(400) : 0;

      todayG
        .selectAll("line")
        .data([0])
        .join("line")
        .attr("stroke", "rgba(255,255,255,0.28)")
        .attr("stroke-dasharray", "4 3")
        .attr("x1", x(origin))
        .attr("x2", x(origin))
        .attr("y1", MARGIN.top)
        .attr("y2", height - MARGIN.bottom);

      const groups = bars
        .selectAll<SVGGElement, Task>("g.task")
        .data(rows, (d) => d.id)
        .join(
          (enter) => {
            const g = enter.append("g").attr("class", "task").style("cursor", "pointer");
            g.append("rect").attr("rx", 6).attr("fill-opacity", 0.88);
            g.append("text")
              .attr("fill", "#fff")
              .attr("font-size", 11)
              .attr("dy", "0.35em")
              .attr("pointer-events", "none");
            return g;
          },
          (update) => update,
          (exit) =>
            exit
              .transition("gantt")
              .duration(duration)
              .style("opacity", 0)
              .remove(),
        )
        .on("pointerenter", (event, d) => {
          tipTitle.textContent = d.name;
          tipValue.textContent = `${d.lane} · ${fmt(day(d.startDay))} – ${fmt(day(d.startDay + d.duration))} · ${d.duration}d`;
          tooltip.style.opacity = "1";
          placeTooltip(event);
        })
        .on("pointermove", (event) => placeTooltip(event))
        .on("pointerleave", hideTooltip);

      groups
        .select("rect")
        .attr("fill", (d) => d.color)
        .transition("gantt")
        .duration(duration)
        .ease(d3.easeCubicOut)
        .attr("x", (d) => x(day(d.startDay)))
        .attr("y", (d) => (y(d.lane) ?? 0) + 4)
        .attr("width", (d) => Math.max(4, x(day(d.startDay + d.duration)) - x(day(d.startDay))))
        .attr("height", () => Math.max(8, y.bandwidth() - 8));

      groups
        .select("text")
        .text((d) => {
          const w = x(day(d.startDay + d.duration)) - x(day(d.startDay));
          return w > 72 ? d.name : "";
        })
        .transition("gantt")
        .duration(duration)
        .attr("x", (d) => x(day(d.startDay)) + 8)
        .attr("y", (d) => (y(d.lane) ?? 0) + y.bandwidth() / 2);

      gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(
          d3
            .axisBottom<Date>(x)
            .ticks(d3.timeWeek.every(1))
            .tickFormat((value) => fmt(value instanceof Date ? value : new Date(value))),
        )
        .call(styleAxis);
      gy.attr("transform", `translate(${MARGIN.left},0)`)
        .call(d3.axisLeft(y).tickSizeOuter(0))
        .call(styleAxis);
    };

    drawRef.current = draw;
    draw(false);
    const ro = new ResizeObserver(() => draw(false));
    ro.observe(container);
    return () => {
      ro.disconnect();
      drawRef.current = () => {};
      svg.selectAll("*").remove();
    };
  }, []);

  useEffect(() => {
    settingsRef.current = { tasks, visible, weeks };
    drawRef.current(true);
  }, [tasks, visible, weeks]);

  const patch = (id: string, next: Partial<Task>) => {
    setTasks((current) => current.map((task) => (task.id === id ? { ...task, ...next } : task)));
  };

  return (
    <div className="flex h-full min-h-0 w-full">
      <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1 bg-[#0a0a0f]">
        <svg ref={svgRef} className="block h-full w-full" />
        <div
          ref={tooltipRef}
          className="pointer-events-none absolute z-10 min-w-[10rem] rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-white opacity-0 shadow-lg backdrop-blur"
          role="tooltip"
          aria-live="polite"
        >
          <p ref={tipTitleRef} className="text-[10px] font-medium uppercase tracking-widest text-white/45" />
          <p ref={tipValueRef} className="mt-0.5 text-sm font-medium" />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          D3.js · SVG · dashed line is today
        </div>
      </div>
      <ControlPanel
        tasks={tasks}
        visible={visible}
        weeks={weeks}
        onWeeks={setWeeks}
        onToggle={(lane) =>
          setVisible((current) => {
            const on = LANES.filter((key) => current[key]).length;
            if (current[lane] && on <= 1) return current;
            return { ...current, [lane]: !current[lane] };
          })
        }
        onPatch={patch}
      />
    </div>
  );
}

function weeksToDays(weeks: number) {
  return weeks * 7 + 2;
}

function ControlPanel({
  tasks,
  visible,
  weeks,
  onWeeks,
  onToggle,
  onPatch,
}: {
  tasks: Task[];
  visible: Record<Lane, boolean>;
  weeks: number;
  onWeeks: (value: number) => void;
  onToggle: (lane: Lane) => void;
  onPatch: (id: string, next: Partial<Task>) => void;
}) {
  return (
    <div
      role="region"
      aria-label="Gantt controls"
      className="relative z-10 flex h-full min-h-0 w-[min(22rem,40vw)] shrink-0 flex-col border-l border-white/10 bg-black/85 text-white backdrop-blur"
    >
      <div className="shrink-0 border-b border-white/10 px-4 pb-3 pt-[4.75rem]">
        <h2 className="text-xs font-medium uppercase tracking-widest text-white/55">Controls</h2>
        <p className="mt-1 text-[11px] text-white/55">Shift a bar — start and duration animate</p>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-3">
        <section>
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/55">Horizon</h3>
          <div role="radiogroup" aria-label="Horizon" className="flex gap-2">
            {[4, 6, 8].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={weeks === value}
                onClick={() => onWeeks(value)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  weeks === value
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-black/40 text-white/60"
                }`}
              >
                {value}w
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-widest text-white/55">Lanes</h3>
          <div className="flex flex-col gap-2">
            {LANES.map((lane) => {
              const on = LANES.filter((key) => visible[key]).length;
              const lastOn = visible[lane] && on <= 1;
              return (
                <button
                  key={lane}
                  type="button"
                  aria-pressed={visible[lane]}
                  disabled={lastOn}
                  onClick={() => onToggle(lane)}
                  className="flex items-center justify-between text-xs font-medium text-white/80 disabled:cursor-not-allowed"
                  style={{ opacity: visible[lane] ? 1 : 0.35 }}
                >
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: LANE_COLOR[lane] }} />
                    {lane}
                  </span>
                  {tasks.filter((task) => task.lane === lane).length}
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <p className="text-[11px] font-medium uppercase tracking-widest text-white/50">Tasks</p>
          {tasks.map((task) => (
            <div key={task.id} className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/80">
                <span className="h-2 w-2 rounded-full" style={{ background: task.color }} />
                {task.name}
              </p>
              <Slider
                label={`${task.name} start (day)`}
                value={task.startDay}
                min={0}
                max={28}
                onChange={(startDay) => onPatch(task.id, { startDay })}
              />
              <Slider
                label={`${task.name} duration`}
                value={task.duration}
                min={2}
                max={16}
                onChange={(duration) => onPatch(task.id, { duration })}
              />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-white/50">
        {label}
        <span className="text-white/80">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-cyan-300"
      />
    </label>
  );
}
