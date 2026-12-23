"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { wishUnlockAt } from "@/lib/wish/wish";
import { useLater } from "@/components/wish/hooks";
import { HEART_PATH, type SceneProps } from "@/components/wish/scenes/types";
import styles from "@/components/wish/wish.module.css";

const HINT = "Pull the arrow down and let go, or just tap";

/** How far the string comes back at most, and how far counts as a pull rather than a tap. */
const MAX_PULL = 90;
const PULL_TO_SHOOT = 18;
/** Where the arrow stops, at the heart. */
const ARROW_END = -58;

interface BowParts {
  limbs: SVGGElement;
  left: SVGLineElement;
  right: SVGLineElement;
  arrow: SVGGElement;
}

interface BowPose {
  limbs: string;
  left: string;
  right: string;
  arrow: string;
}

/**
 * The bow drawn back by `pull`, with the arrow at `arrowY`, as four transforms.
 *
 * The drawing at rest has the limbs as one curve from (56, 380) through a
 * control point at (150, 270) to (244, 380), and the string straight between
 * their tips. Pulled, the tips come in and up and the curve flattens: that is
 * the limbs scaled about the middle of the string's line and lifted, which
 * lands every point exactly where bending the curve itself would (the old page
 * rewrote the path on every frame). The string is two straight halves from the
 * nock to each tip: a one-unit line each, turned and stretched.
 */
function bowPose(pull: number, arrowY: number): BowPose {
  const tipY = 380 - 0.1 * pull;
  const nockY = 380 + pull;
  const half = (tipX: number): { length: number; degrees: number } => ({
    length: Math.hypot(tipX - 150, tipY - nockY),
    degrees: (Math.atan2(tipY - nockY, tipX - 150) * 180) / Math.PI,
  });
  const left = half(56 + 0.12 * pull);
  const right = half(244 - 0.12 * pull);
  /* The left half turns through 180 degrees: kept on one side of it, so it never spins round. */
  const leftDegrees = left.degrees > 0 ? left.degrees - 360 : left.degrees;

  return {
    limbs: `translate(150px, ${tipY}px) scale(${(188 - 0.24 * pull) / 188}, ${(55 - 0.225 * pull) / 55}) translate(-150px, -380px)`,
    left: `translate(150px, ${nockY}px) rotate(${leftDegrees}deg) scaleX(${left.length})`,
    right: `translate(150px, ${nockY}px) rotate(${right.degrees}deg) scaleX(${right.length})`,
    arrow: `translate(0px, ${arrowY}px)`,
  };
}

const REST = bowPose(0, 0);

function setPose(parts: BowParts, pose: BowPose): void {
  parts.limbs.style.transform = pose.limbs;
  parts.left.style.transform = pose.left;
  parts.right.style.transform = pose.right;
  parts.arrow.style.transform = pose.arrow;
}

/**
 * A movement of the bow, planned in full and handed to the browser to play:
 * `pose(k)` sampled from k = 0 to 1 into keyframes for each part, one Web
 * Animation each. Resolves when it has played, with the last pose set.
 */
function playBow(parts: BowParts, ms: number, samples: number, pose: (k: number) => [number, number]): Promise<void> {
  const frames = Array.from({ length: samples + 1 }, (_, index) => bowPose(...pose(index / samples)));
  const timing: KeyframeAnimationOptions = { duration: ms, easing: "linear", fill: "forwards" };
  const animations = (["limbs", "left", "right", "arrow"] as const).map((part) =>
    parts[part].animate(
      frames.map((frame) => ({ transform: frame[part] })),
      timing,
    ),
  );

  return animations[0].finished.then(
    () => {
      setPose(parts, frames[frames.length - 1]);
      for (const animation of animations) {
        animation.cancel();
      }
    },
    () => undefined,
  );
}

/**
 * Scene 1: an arrow drawn and shot at a heart. Pull the string down and let go,
 * or just tap (or press Enter) and it draws and shoots by itself. With a
 * birthday still ahead, a countdown to its midnight first, with a way to peek.
 */
export default function OpeningScene({
  wish,
  theme,
  reduced,
  hidden,
  next,
  onGesture,
  onShot,
}: SceneProps & {
  /** A tap or key press: the moment browsers allow sound to start. */
  onGesture: () => void;
  /** The arrow is away: the music starts. */
  onShot: () => void;
}): ReactElement {
  const later = useLater();
  const svgRef = useRef<SVGSVGElement>(null);
  const limbsRef = useRef<SVGGElement>(null);
  const leftRef = useRef<SVGLineElement>(null);
  const rightRef = useRef<SVGLineElement>(null);
  const arrowRef = useRef<SVGGElement>(null);
  const busy = useRef(false);
  const drag = useRef<{ startY: number; scale: number; pull: number } | null>(null);
  const [hit, setHit] = useState(false);

  /* Only ever drawn in the browser (the player waits for its fonts), so the clock may be read here. */
  const [unlockAt] = useState(() => wishUnlockAt(wish.date, new Date()));
  /* The opening is 00:00 India time; a phone set to another zone is told so. */
  const [inIndia] = useState(() => {
    try {
      return ["Asia/Kolkata", "Asia/Calcutta"].includes(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      return true;
    }
  });
  const [peeked, setPeeked] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const locked = unlockAt !== null && !peeked && now < unlockAt.getTime();

  /* The countdown ticks at each whole second, and not while the tab is hidden. */
  useEffect(() => {
    if (!locked || hidden) {
      return;
    }

    const id = window.setTimeout(() => setNow(Date.now()), 1000 - (Date.now() % 1000) + 10);

    return () => window.clearTimeout(id);
  }, [locked, hidden, now]);

  useEffect(() => {
    if (!hidden) {
      setNow(Date.now());
    }
  }, [hidden]);

  const parts = (): BowParts | null => {
    const [limbs, left, right, arrow] = [limbsRef.current, leftRef.current, rightRef.current, arrowRef.current];

    return limbs && left && right && arrow ? { limbs, left, right, arrow } : null;
  };

  const shake = (): void => {
    if (!reduced) {
      svgRef.current?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(0)" }],
        { duration: 300 },
      );
    }
  };

  const shoot = (from: number): void => {
    const bow = parts();

    busy.current = true;
    onShot();

    if (bow === null || reduced) {
      if (bow !== null) {
        setPose(bow, REST);
      }
      setHit(true);
      later(next, 600);
      return;
    }

    /* The string snaps home in the first third; the arrow flies to the heart. */
    void playBow(bow, 240, 16, (k) => [Math.max(0, from * (1 - k * 3)), from + (ARROW_END - from) * k * k]).then(() => {
      /* The string shivers, the heart bursts, the arrow fades. */
      void playBow(bow, 300, 24, (k) => [Math.sin(k * Math.PI * 3) * (1 - k) * -10, ARROW_END]);
      setHit(true);
      bow.arrow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 300, fill: "forwards" });
      later(next, 1300);
    });
  };

  /* A tap: the bow draws itself, then shoots. */
  const auto = (): void => {
    const bow = parts();

    if (busy.current) {
      return;
    }

    if (locked) {
      shake();
      return;
    }

    busy.current = true;

    if (bow === null || reduced) {
      shoot(0);
      return;
    }

    void playBow(bow, 420, 16, (k) => {
      const pull = 85 * (1 - (1 - k) ** 2);
      return [pull, pull];
    }).then(() => later(() => shoot(85), 120));
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>): void => {
    onGesture();

    if (busy.current) {
      return;
    }

    if (locked) {
      shake();
      return;
    }

    const svg = event.currentTarget;
    /* Read once, here, never while dragging. */
    drag.current = { startY: event.clientY, scale: 460 / Math.max(1, svg.clientHeight), pull: 0 };

    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      /* A pointer the browser no longer knows: the drag simply ends with it. */
    }
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>): void => {
    const bow = parts();
    const current = drag.current;

    if (current === null || busy.current || bow === null) {
      return;
    }

    current.pull = Math.max(0, Math.min(MAX_PULL, (event.clientY - current.startY) * current.scale));
    setPose(bow, bowPose(current.pull, current.pull));
  };

  const onPointerUp = (): void => {
    const current = drag.current;
    const bow = parts();

    if (current === null || busy.current) {
      return;
    }

    drag.current = null;

    if (current.pull > PULL_TO_SHOOT) {
      shoot(current.pull);
    } else {
      if (bow !== null) {
        setPose(bow, REST);
      }
      auto();
    }
  };

  const onPointerCancel = (): void => {
    const bow = parts();

    drag.current = null;

    if (!busy.current && bow !== null) {
      setPose(bow, REST);
    }
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onGesture();
      auto();
    }
  };

  const peek = (): void => {
    setPeeked(true);
    svgRef.current?.focus();
  };

  const left = unlockAt === null ? 0 : Math.max(0, unlockAt.getTime() - now);
  const hours = Math.floor(left / 3_600_000);
  const minutes = String(Math.floor((left % 3_600_000) / 60_000)).padStart(2, "0");
  const seconds = String(Math.floor((left % 60_000) / 1000)).padStart(2, "0");

  return (
    <div className={styles.scene}>
      <p className={styles.kick}>{wish.to.trim() || "Hey"}, this is for you</p>
      <h2>Aim for the heart</h2>

      <svg
        ref={svgRef}
        className={styles.bow}
        viewBox="0 0 300 460"
        role="button"
        tabIndex={0}
        aria-label="Pull the arrow and let go"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
      >
        <circle cx="150" cy="76" r="62" fill="none" stroke={theme.ps} strokeOpacity=".22" strokeWidth="2" />
        <circle cx="150" cy="76" r="42" fill="none" stroke={theme.ps} strokeOpacity=".35" strokeWidth="2" />
        <path className={hit ? styles.heartHit : styles.heart} d={HEART_PATH} fill={theme.pa} />
        {hit && !reduced ? (
          <g>
            {Array.from({ length: 12 }, (_, index) => {
              const angle = (index / 12) * Math.PI * 2;
              const reach = 70 + (index % 3) * 22;

              return (
                <g key={index} transform="translate(105 52) scale(.3)">
                  <path
                    className={styles.burst}
                    d={HEART_PATH}
                    fill={index % 2 ? theme.ps : theme.pa}
                    style={
                      {
                        "--x": `${((Math.cos(angle) * reach) / 0.3).toFixed(0)}px`,
                        "--y": `${((Math.sin(angle) * reach) / 0.3).toFixed(0)}px`,
                      } as CSSProperties
                    }
                  />
                </g>
              );
            })}
          </g>
        ) : null}

        {/* The limbs: strokes kept their width however the group is scaled. */}
        <g ref={limbsRef} className={styles.bowPart} style={{ transform: REST.limbs }}>
          <path d="M56 380Q150 270 244 380" fill="none" stroke={theme.pa} strokeWidth="10.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path
            d="M56 380Q150 270 244 380"
            fill="none"
            stroke="#fff"
            strokeOpacity=".35"
            strokeWidth="2.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            transform="translate(0 -3)"
          />
        </g>

        {/* The string, in two halves from the nock. */}
        <line ref={leftRef} className={styles.bowPart} style={{ transform: REST.left }} x1="0" y1="0" x2="1" y2="0" stroke="#fff" strokeWidth="1.9" vectorEffect="non-scaling-stroke" />
        <line ref={rightRef} className={styles.bowPart} style={{ transform: REST.right }} x1="0" y1="0" x2="1" y2="0" stroke="#fff" strokeWidth="1.9" vectorEffect="non-scaling-stroke" />

        <g ref={arrowRef} className={styles.bowPart} style={{ transform: REST.arrow }}>
          <rect x="148" y="150" width="4" height="228" rx="2" fill={theme.ps} />
          <path d="M150 132L140 156H160Z" fill="#fff" />
          <path d="M150 344L137 364V380L150 367L163 380V364Z" fill={theme.pa} />
        </g>
      </svg>

      <p className={styles.hint}>{locked ? "" : HINT}</p>

      {locked && unlockAt !== null ? (
        <div className={styles.countdown}>
          Opens at 12 midnight{inIndia ? "" : " (India time)"}, as{" "}
          {unlockAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })} begins
          <b role="timer">
            {hours}h {minutes}m {seconds}s
          </b>
          <button type="button" className={styles.peek} onClick={peek}>
            Can&apos;t wait? Take a peek
          </button>
        </div>
      ) : null}
    </div>
  );
}
