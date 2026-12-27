import { cn } from "@/lib/cn";
import { handPaths, pointLines, type DrawnHands } from "./handShape";
import "./signStage.css";

export interface HandFigureProps {
  hands: DrawnHands;
  /** What the drawing shows, for people who do not see it. Leave out when text next to it says the same. */
  label?: string;
  /** For small pictures in a list: a hand that is not there is left out, and the edges are thicker. */
  simple?: boolean;
  /** Draws the measured points and lines instead of the hand: what RTSLR works with. */
  points?: boolean;
  className?: string;
}

/**
 * Two hands drawn from measured points as soft, solid shapes. Fingers lie over the palm, each with an edge, so a
 * bent or crossed finger can be told apart. Colours come from the surrounding tone; see signStage.css.
 */
export function HandFigure({ hands, label, simple = false, points = false, className }: HandFigureProps) {
  return (
    <svg
      viewBox="-70 -70 1140 1140"
      className={cn("hand-figure", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {hands.map((hand, side) => {
        if (hand.shown === 0 && simple) return null;
        return (
          <g key={side} className="hand-figure-hand" data-side={side} opacity={hand.shown}>
            {points ? <Points of={hand.points} /> : <Hand of={hand.points} edge={simple ? 22 : 14} />}
          </g>
        );
      })}
    </svg>
  );
}

type Shape = DrawnHands[number]["points"];

function Hand({ of, edge }: { of: Shape; edge: number }) {
  const { palm, fingers, creases, widths, thickness } = handPaths(of);
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path className="hand-figure-edge" d={palm} strokeWidth={thickness + edge} />
      {fingers.map((d, i) => <path key={i} className="hand-figure-edge" d={d} strokeWidth={widths[i] + edge} />)}
      <path className="hand-figure-skin hand-figure-palm" d={palm} strokeWidth={thickness} />
      {fingers.map((d, i) => (
        <g key={i}>
          <path className="hand-figure-edge" d={creases[i]} strokeWidth={widths[i] + edge} />
          <path className="hand-figure-skin" d={d} strokeWidth={widths[i]} />
        </g>
      ))}
    </g>
  );
}

function Points({ of }: { of: Shape }) {
  return (
    <>
      <path className="hand-figure-lines" d={pointLines(of)} />
      {of.map(([x, y], i) => (
        <circle key={i} className="hand-figure-point" cx={x.toFixed(1)} cy={y.toFixed(1)} r={i % 4 === 0 && i > 0 ? 15 : 11} />
      ))}
    </>
  );
}
