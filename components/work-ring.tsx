"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CARDS } from "@/lib/cards";
import CardArt from "./card-art";

const DISCIPLINES = ["AI", "Creative", "Web", "Desktop", "Mobile"] as const;

function tagCount(tag: string) {
  return CARDS.filter((c) => c.tags.includes(tag)).length;
}

function mod360(a: number) {
  return ((a % 360) + 360) % 360;
}

function facingDiff(a: number) {
  const d = mod360(a);
  return d > 180 ? 360 - d : d;
}

/* ---------------- ring ---------------- */
export default function WorkRing() {
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const rotRef = useRef(0);
  const velRef = useRef(0);
  const draggingRef = useRef(false);
  const snapRef = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const movedRef = useRef(false);
  const radiusRef = useRef(1358);
  const stepRef = useRef(360 / CARDS.length);

  const [filters, setFilters] = useState<Set<string>>(new Set());
  const [activeIdx, setActiveIdx] = useState(0);
  const [flipped, setFlipped] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  const visible = useMemo(
    () =>
      CARDS.map((card, i) => ({ card, i })).filter(
        ({ card }) => filters.size === 0 || card.tags.some((t) => filters.has(t)),
      ),
    [filters],
  );
  const n = visible.length;

  /* recompute step + radius whenever the visible set changes */
  useEffect(() => {
    const stage = stageRef.current;
    const ring = ringRef.current;
    if (!stage || !ring) return;
    const probe = document.createElement("div");
    probe.style.width = "var(--card-w)";
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    stage.appendChild(probe);
    const cardW = probe.getBoundingClientRect().width || 320;
    probe.remove();
    const step = 360 / Math.max(n, 1);
    stepRef.current = step;
    const radius = (cardW / 2 / Math.tan(Math.PI / Math.max(n, 3))) * 1.166;
    radiusRef.current = radius;
    ring.style.setProperty("--radius", `${radius.toFixed(1)}px`);
    rotRef.current = 0;
    velRef.current = 0;
    snapRef.current = 0;
    applyFrame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  /* ---------------- animation frame ---------------- */
  const applyFrame = useCallback(() => {
    const ring = ringRef.current;
    const step = stepRef.current;
    if (!ring) return;
    const rot = rotRef.current;
    ring.style.transform = `translateZ(calc(-1 * var(--radius))) rotateY(${rot.toFixed(3)}deg)`;

    // classify cards imperatively (avoid per-frame react renders)
    let frontIdx = 0;
    let bestDiff = 999;
    for (let k = 0; k < n; k++) {
      const diff = facingDiff(k * step + rot);
      const el = cardEls.current[k];
      if (!el) continue;
      const isFront = diff < step / 2;
      if (diff < bestDiff) {
        bestDiff = diff;
        frontIdx = k;
      }
      el.dataset.front = isFront ? "1" : "0";
      el.dataset.pass = diff <= 90 ? "1" : "0";
      el.dataset.rear = diff > 90 ? "1" : "0";
      el.dataset.back = diff > 132 ? "1" : "0";
      el.dataset.tier = diff <= 26 ? "near" : diff <= 66 ? "mid" : "far";
    }
    setActiveIdx((prev) => (prev === frontIdx ? prev : frontIdx));
  }, [n]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const loop = () => {
      if (!draggingRef.current) {
        if (Math.abs(velRef.current) > 0.02) {
          rotRef.current += velRef.current;
          velRef.current *= 0.94;
          snapRef.current = null;
        } else if (snapRef.current !== null) {
          const target = snapRef.current;
          const d = target - rotRef.current;
          if (Math.abs(d) < 0.05) {
            rotRef.current = target;
            snapRef.current = null;
            velRef.current = 0;
          } else {
            rotRef.current += d * (reduced ? 1 : 0.12);
          }
        }
        applyFrame();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    setLive(true);
    return () => cancelAnimationFrame(raf);
  }, [applyFrame]);

  /* ---------------- drag / physics ---------------- */
  const endDragRef = useRef<() => void>(() => {});
  const suppressClickRef = useRef(false);
  const flipActionRef = useRef<((idx: number) => void) | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      draggingRef.current = true;
      movedRef.current = false;
      lastXRef.current = e.clientX;
      velRef.current = 0;
      snapRef.current = null;
      const moveReal = (ev: PointerEvent) => {
        if (!draggingRef.current) return;
        const dx = ev.clientX - lastXRef.current;
        lastXRef.current = ev.clientX;
        if (Math.abs(dx) > 2) movedRef.current = true;
        const deg = dx * (180 / (radiusRef.current * Math.PI)) * 4;
        rotRef.current += deg;
        velRef.current = deg;
        applyFrame();
      };
      const up = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", moveReal);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        endDragRef.current();
        if (!movedRef.current) {
          // click retargeting quirk: hit-test manually at the pointer position
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          const flip = el?.closest?.("button.wk-card__flip");
          if (flip) {
            const cardEl = flip.closest(".wk-card");
            const idx = cardEl?.getAttribute("data-idx");
            if (idx !== null && idx !== undefined) {
              suppressClickRef.current = true;
              flipActionRef.current?.(parseInt(idx, 10));
            }
          }
        }
      };
      window.addEventListener("pointermove", moveReal, { passive: true });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyFrame],
  );

  // drag handled via window listeners registered in onPointerDown

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const step = stepRef.current;
    // snap to nearest card
    const target = Math.round(rotRef.current / step) * step;
    snapRef.current = target;
    if (!movedRef.current) velRef.current = 0;
  }, []);
  endDragRef.current = endDrag;

  /* ---------------- rotate helpers ---------------- */
  const rotateTo = useCallback(
    (idx: number) => {
      const step = stepRef.current;
      const current = rotRef.current;
      let target = -idx * step;
      // take the shortest path
      let delta = mod360(target - current);
      if (delta > 180) delta -= 360;
      snapRef.current = current + delta;
      velRef.current = 0;
    },
    [],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      const s = stepRef.current;
      const target = Math.round(rotRef.current / s) * s + dir * s;
      snapRef.current = target;
      velRef.current = 0;
    },
    [],
  );

  const onCardClick = useCallback(
    (idx: number) => {
      if (movedRef.current) return;
      const isFront = cardEls.current[idx]?.dataset.front === "1";
      const card = visible[idx].card;
      if (!isFront) {
        rotateTo(idx);
      } else {
        setFlipped((f) => (f === card.id ? null : card.id));
      }
    },
    [visible, rotateTo],
  );
  flipActionRef.current = onCardClick;

  /* keyboard */
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    },
    [step],
  );

  /* ---------------- filters ---------------- */
  const toggleFilter = useCallback((tag: string) => {
    setFlipped(null);
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }, []);

  const active = visible[activeIdx]?.card ?? visible[0]?.card ?? CARDS[0];
  const activeIsFlipped = flipped === active?.id;

  return (
    <section id="work" className="wk" aria-label="Selected work ring">
      {/* ---------- discipline filter bar ---------- */}
      <div className="wk-bar__wrap">
        <div className="wk-bar">
          <span className="wk-bar__label">Discipline</span>
          {DISCIPLINES.map((tag) => (
            <button
              key={tag}
              type="button"
              className="wk-sw"
              aria-pressed={filters.has(tag)}
              onClick={() => toggleFilter(tag)}
            >
              <i className="wk-sw__rule" aria-hidden="true" />
              {tag}
              <span className="wk-sw__n">{tagCount(tag)}</span>
            </button>
          ))}
          <span className="wk-bar__count">
            {String(n).padStart(2, "0")} of {CARDS.length}
          </span>
        </div>
      </div>

      {/* ---------- ring ---------- */}
      <div className="wk-ring" data-live={live ? "1" : "0"}>
        <div
          ref={stageRef}
          className="wk-ring__stage"
          role="group"
          aria-roledescription="carousel"
          aria-label="Twelve years catalogued. Drag to spin the ring."
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
        >
          <div ref={ringRef} className="wk-ring__ring">
            {/* core */}
            <div className="wk-core" aria-hidden="true">
              <div className="wk-core__float">
                <i className="wk-core__halo" />
                <i className="wk-core__iris" />
                <i className="wk-core__hot" />
              </div>
            </div>

            {/* tethers */}
            {visible.map(({ card, i }) => (
              <div
                key={`t-${card.id}`}
                aria-hidden="true"
                className="wk-tether"
                style={{
                  transform: `rotateY(${(i * (360 / Math.max(n, 1)) - 90).toFixed(3)}deg)`,
                  opacity: 0.9,
                }}
              >
                <i className="wk-tether__line" />
                <i
                  className="wk-tether__runner"
                  style={{ ["--runner-delay" as string]: `${-(parseFloat(card.seed) * 5.4).toFixed(2)}s` }}
                />
              </div>
            ))}

            {/* cards */}
            {visible.map(({ card, i }, k) => {
              const step = 360 / Math.max(n, 1);
              const diff = facingDiff(k * step);
              const isFront = k === 0;
              return (
                <div
                  key={card.id}
                  ref={(el) => {
                    cardEls.current[k] = el;
                  }}
                  className="wk-card"
                  data-idx={k}
                  data-front={isFront ? "1" : "0"}
                  data-pass={diff <= 90 ? "1" : "0"}
                  data-tier={k === 0 ? "near" : k * step <= 66 ? "mid" : "far"}
                  data-rear={k === 0 ? "0" : "1"}
                  data-back={k === 0 ? "0" : "1"}
                  style={{
                    transform: `rotateY(${(k * step).toFixed(3)}deg) translateZ(var(--radius))`,
                    ["--seed" as string]: card.seed,
                    ["--float-delay" as string]: `${(-parseFloat(card.seed) * 9.2).toFixed(2)}s`,
                    ["--float-dur" as string]: `${(7.6 + parseFloat(card.seed) * 3.4).toFixed(2)}s`,
                  }}
                >
                  <div className="wk-card__float">
                    <div className="wk-card__tilt">
                      <button
                        type="button"
                        className="wk-card__flip"
                        data-flipped={activeIsFlipped && isFront ? "1" : "0"}
                        aria-label={`Bring ${card.title} to the front`}
                        onClick={() => {
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return;
                          }
                          onCardClick(k);
                        }}
                      >
                        {/* ------- front face ------- */}
                        <span className="wk-face wk-face--front">
                          <span className="wk-glass" aria-hidden="true" />
                          <span className="wk-foil" aria-hidden="true" />
                          <span className="wk-face__head">
                            <span className="wk-face__job">{card.job}</span>
                            <span className="wk-face__span">{card.span}</span>
                          </span>
                          <span className="wk-face__art">
                            <CardArt index={parseInt(card.job, 10)} seed={card.seed} />
                            <span className="wk-art__grade" aria-hidden="true" />
                            <span className="wk-media__cap">
                              <span>{card.mediaLabel || card.title}</span>
                              <span className="wk-media__pips" aria-hidden="true">
                                {Array.from({ length: 4 }, (_, p) => (
                                  <i key={p} data-on={p === card.bits % 4 ? "1" : "0"} />
                                ))}
                              </span>
                            </span>
                          </span>
                          <span className="wk-face__meta">
                            <span className="wk-face__title">{card.title}</span>
                            <span className="wk-face__org">{card.org}</span>
                          </span>
                        </span>

                        {/* ------- back face ------- */}
                        <span className="wk-face wk-face--back">
                          <span className="wk-glass" aria-hidden="true" />
                          <span className="wk-face__head">
                            <span className="wk-face__job">{card.job}</span>
                            <span className="wk-face__span">{card.span}</span>
                          </span>
                          <span className="wk-back-flow">
                            <span className="wk-back__title">{card.title}</span>
                            {card.back.map((b, bi) => (
                              <span key={bi}>
                                <span className="wk-back__dt">{b.dt}</span>
                                <span className={`wk-back__dd${b.hi ? " is-hi" : ""}`}>{b.dd}</span>
                              </span>
                            ))}
                          </span>
                          <span className="wk-back__foot">
                            <span className="wk-back__stack">
                              {card.chips.map((chip) => (
                                <span key={chip} className="wk-chip">
                                  {chip}
                                </span>
                              ))}
                            </span>
                            <span className="wk-bits" aria-hidden="true">
                              {Array.from({ length: 6 }, (_, b) => (
                                <i key={b} className={`wk-bit${b % 3 === 1 ? " is-on" : ""}`} />
                              ))}
                            </span>
                          </span>
                        </span>

                        <span className="wk-edge wk-edge--r" aria-hidden="true" />
                        <span className="wk-edge wk-edge--l" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ---------- HUD caption ---------- */}
        {active && (
          <div className="wk-hud">
            <button type="button" className="wk-arrow" aria-label="Previous work" onClick={() => step(-1)}>
              ‹
            </button>
            <div className="wk-read">
              <span className="wk-hud__org">
                {active.org} · {active.span}
              </span>
              <p className="wk-hud__line">
                {active.back[0]?.dd || `${active.title} — ${active.org}.`}
              </p>
              <div className="wk-links">
                <a className="wk-out" href="https://github.com/Adamska" target="_blank" rel="noopener noreferrer">
                  See the project <span aria-hidden="true">→</span>
                </a>
                <a className="wk-out" href="https://github.com/Adamska" target="_blank" rel="noopener noreferrer">
                  Live site <span aria-hidden="true">↗</span>
                </a>
                <a className="wk-out" href="https://github.com/Adamska" target="_blank" rel="noopener noreferrer">
                  Source <span aria-hidden="true">↗</span>
                </a>
              </div>
              <span className="wk-hint">Click the card to turn it over</span>
            </div>
            <button type="button" className="wk-arrow" aria-label="Next work" onClick={() => step(1)}>
              ›
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
