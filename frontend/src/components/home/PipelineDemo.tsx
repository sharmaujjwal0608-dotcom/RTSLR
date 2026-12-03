"use client";

import { Camera, Cpu, FileText, Hand, Layers, Pause, Play } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { usePageVisible, usePrefersReducedMotion } from "@/components/hero3d/hooks";
import { defineMessages, useMessages } from "@/i18n";
import { cn } from "@/lib/cn";
import { FINGERTIP_INDICES, HAND_POINTS, HAND_VIEWBOX, HandGlyph } from "@/components/marketing/handGeometry";

const messages = defineMessages({
  en: {
    stagesLabel: "Recognition pipeline, in order",
    play: "Play the sequence",
    stageLabels: ["Camera", "Landmarks", "Features", "Model", "Transcript"],
    pause: "Pause",
    caption: "Illustrative sequence. The hand pose and transcript letter are separate examples.",
    stages: [
      {
        title: "Camera",
        text: "You start the camera with a click. Each frame is read inside the browser tab and then discarded; none is uploaded or saved.",
      },
      {
        title: "Hand landmarks",
        text: "A hand-tracking model finds up to two hands and places 21 points on each: the wrist and every finger joint.",
      },
      {
        title: "Feature extraction",
        text: "Each hand becomes 63 numbers. When two hands are present they are joined into one 156-number description that also records how the hands sit relative to each other.",
      },
      {
        title: "Model recognition",
        text: "The selected model scores that description against the signs it knows, or says it is uncertain. Which model is running is always labelled.",
      },
      {
        title: "Editable transcript",
        text: "Recent frames must agree and the pose must be held before a letter is added. In the Studio, you can edit it, have it read aloud or export the text.",
      },
    ],
  },
  hi: {
    stagesLabel: "पहचान की प्रक्रिया, क्रम से",
    play: "क्रम चलाएँ",
    stageLabels: ["कैमरा", "लैंडमार्क", "फ़ीचर", "मॉडल", "ट्रांसक्रिप्ट"],
    pause: "रोकें",
    caption: "प्रक्रिया का चित्रण। हाथ की मुद्रा और ट्रांसक्रिप्ट का अक्षर अलग-अलग उदाहरण हैं।",
    stages: [
      {
        title: "कैमरा",
        text: "कैमरा आपके क्लिक से शुरू होता है। हर फ़्रेम ब्राउज़र टैब के भीतर पढ़ा जाता है और फिर छोड़ दिया जाता है; कोई फ़्रेम अपलोड या सहेजा नहीं जाता।",
      },
      {
        title: "हाथ के लैंडमार्क",
        text: "हाथ पहचानने वाला मॉडल अधिकतम दो हाथ ढूँढता है और हर हाथ पर 21 बिंदु रखता है: कलाई और उँगलियों का हर जोड़।",
      },
      {
        title: "फ़ीचर निकालना",
        text: "हर हाथ 63 संख्याओं में बदलता है। दो हाथ होने पर उन्हें 156 संख्याओं के एक विवरण में जोड़ा जाता है, जिसमें यह भी दर्ज होता है कि दोनों हाथ एक-दूसरे के सापेक्ष कहाँ हैं।",
      },
      {
        title: "मॉडल से पहचान",
        text: "चुना गया मॉडल इस विवरण की तुलना उन संकेतों से करता है जिन्हें वह जानता है, या बताता है कि वह अनिश्चित है। कौन-सा मॉडल चल रहा है, यह हमेशा लिखा रहता है।",
      },
      {
        title: "संपादन योग्य ट्रांसक्रिप्ट",
        text: "अक्षर तभी जुड़ता है जब हाल के फ़्रेम सहमत हों और मुद्रा स्थिर रहे। स्टूडियो में आप पाठ संपादित कर सकते हैं, सुन सकते हैं या निर्यात कर सकते हैं।",
      },
    ],
  },
});

const stages = [
  { icon: Camera, hue: "peach" },
  { icon: Hand, hue: "teal" },
  { icon: Layers, hue: "blue" },
  { icon: Cpu, hue: "violet" },
  { icon: FileText, hue: "sand" },
] as const;
const STEP_MS = 4200;

/* ---------------------------------------------------------------- scenes */

const FRAME = (
  <>
    <rect x={20} y={16} width={280} height={208} rx={18} className="fill-surface stroke-[color:var(--home-highlight)]" strokeWidth={1.5} />
    <g className="stroke-ink" strokeWidth={2.5} strokeLinecap="round" fill="none">
      <path d="M36 52V40a8 8 0 0 1 8-8h12" />
      <path d="M264 32h12a8 8 0 0 1 8 8v12" />
      <path d="M284 188v12a8 8 0 0 1-8 8h-12" />
      <path d="M56 208H44a8 8 0 0 1-8-8v-12" />
    </g>
  </>
);

const HAND_IN_FRAME = "translate(84 26) scale(0.76)";

function tip(index: number, offsetX: number, mirrored: boolean, scale: number, offsetY: number) {
  const point = HAND_POINTS[index];
  const x = mirrored ? HAND_VIEWBOX.width - point.x : point.x;
  return { x: offsetX + x * scale, y: offsetY + point.y * scale };
}

const PAIR_SCALE = 0.56;
const PAIR_Y = 48;
const PAIR_A_X = 30;
const PAIR_B_X = 178;

const VECTOR_BARS = [34, 52, 22, 44, 60, 28, 48, 18, 40, 56, 30, 46];

function Scene({ stage }: { stage: number }) {
  switch (stage) {
    case 0:
      return (
        <>
          {FRAME}
          <HandGlyph transform={HAND_IN_FRAME} />
          <circle cx={52} cy={48} r={5} className="fill-accent" />
        </>
      );
    case 1:
      return (
        <>
          {FRAME}
          <HandGlyph transform={HAND_IN_FRAME} bones dots />
        </>
      );
    case 2: {
      const wristA = tip(0, PAIR_A_X, false, PAIR_SCALE, PAIR_Y);
      const wristB = tip(0, PAIR_B_X, true, PAIR_SCALE, PAIR_Y);
      return (
        <>
          <HandGlyph transform={`translate(${PAIR_A_X} ${PAIR_Y}) scale(${PAIR_SCALE})`} bones dots />
          <HandGlyph transform={`translate(${PAIR_B_X} ${PAIR_Y}) scale(${PAIR_SCALE})`} bones dots mirrored />
          <g className="stroke-[color:var(--home-highlight)]" strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round">
            {FINGERTIP_INDICES.map((index) => {
              const a = tip(index, PAIR_A_X, false, PAIR_SCALE, PAIR_Y);
              const b = tip(index, PAIR_B_X, true, PAIR_SCALE, PAIR_Y);
              return <line key={index} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            })}
          </g>
          <line
            x1={wristA.x}
            y1={wristA.y}
            x2={wristB.x}
            y2={wristB.y}
            className="stroke-ink"
            strokeWidth={2}
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <text x={wristA.x} y={212} textAnchor="middle" className="fill-muted font-mono text-label">
            A
          </text>
          <text x={wristB.x} y={212} textAnchor="middle" className="fill-muted font-mono text-label">
            B
          </text>
        </>
      );
    }
    case 3:
      return (
        <>
          <g className="fill-[var(--home-highlight)] opacity-60">
            {VECTOR_BARS.map((width, index) => (
              <rect key={index} x={24} y={36 + index * 14} width={width} height={6} rx={3} />
            ))}
          </g>
          <path d="M96 120h22m-7-7 7 7-7 7" className="stroke-ink" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x={130} y={70} width={84} height={100} rx={16} className="fill-surface stroke-ink" strokeWidth={2} />
          <g className="stroke-line-strong" strokeWidth={1.5}>
            <path d="M152 96 192 108M152 96 192 132M152 120 192 108M152 120 192 132M152 144 192 108M152 144 192 132" />
          </g>
          <g className="fill-[var(--home-highlight)]">
            <circle cx={152} cy={96} r={5} />
            <circle cx={152} cy={120} r={5} />
            <circle cx={152} cy={144} r={5} />
            <circle cx={192} cy={108} r={5} />
            <circle cx={192} cy={132} r={5} />
          </g>
          <path d="M224 120h22m-7-7 7 7-7 7" className="stroke-ink" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <g>
            <rect x={258} y={94} width={44} height={8} rx={4} className="fill-ink" />
            <rect x={258} y={116} width={22} height={8} rx={4} className="fill-line-strong" />
            <rect x={258} y={138} width={12} height={8} rx={4} className="fill-line-strong" />
          </g>
        </>
      );
    default:
      return (
        <>
          <g>
            {Array.from({ length: 8 }, (_, index) => (
              <rect
                key={index}
                x={36 + index * 32}
                y={36}
                width={24}
                height={10}
                rx={5}
                className={index < 6 ? "fill-success-ink" : "fill-surface stroke-line-strong"}
                strokeWidth={1.5}
              />
            ))}
          </g>
          <rect x={36} y={64} width={248} height={10} rx={5} className="fill-surface stroke-line-strong" strokeWidth={1.5} />
          <rect x={36} y={64} width={248} height={10} rx={5} className="fill-success" />
          <path d="M160 86v20m-7-7 7 7 7-7" className="stroke-ink" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <rect x={36} y={118} width={248} height={90} rx={16} className="fill-surface stroke-ink" strokeWidth={2} />
          <g className="fill-[var(--home-highlight)] opacity-35">
            <rect x={54} y={138} width={150} height={10} rx={5} />
            <rect x={54} y={158} width={196} height={10} rx={5} />
            <rect x={54} y={178} width={64} height={10} rx={5} />
          </g>
          <text x={129} y={189} className="fill-ink font-mono" fontSize={20} fontWeight={700}>A</text>
          <rect x={146} y={174} width={2} height={18} rx={1} className="fill-ink" />
        </>
      );
  }
}

/** The sequence starts in view and can be paused or explored one step at a time. */
export function PipelineDemo() {
  const t = useMessages(messages);
  const reduce = usePrefersReducedMotion();
  const pageVisible = usePageVisible();
  const descriptionId = useId();
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [playback, setPlayback] = useState<boolean | null>(null);
  const playing = playback ?? !reduce;
  const stage = t.stages[active];
  const StageIcon = stages[active].icon;
  const lastStage = stages.length - 1;

  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || !pageVisible) return;
    const timer = setTimeout(() => {
      if (active >= lastStage) setPlayback(false);
      else setActive(active + 1);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, inView, pageVisible, active, lastStage]);

  function toggle() {
    if (playing) {
      setPlayback(false);
      return;
    }
    if (active >= lastStage) setActive(0);
    setPlayback(true);
  }

  return (
    <div ref={root} className="overflow-hidden rounded-panel border border-line bg-background shadow-soft">
      <ol aria-label={t.stagesLabel} className="grid grid-cols-3 gap-2 border-b border-line p-3 sm:grid-cols-5 sm:p-4">
        {stages.map(({ icon: Icon, hue }, index) => {
          const current = index === active;
          return (
            <li key={hue} data-hue={hue} className="home-tone">
              <button
                type="button"
                aria-pressed={current}
                aria-controls={descriptionId}
                onClick={() => {
                  setPlayback(false);
                  setActive(index);
                }}
                className={cn(
                  "flex h-full min-h-14 w-full flex-col items-center justify-center gap-1.5 rounded-field border px-1 py-2 text-center text-caption font-semibold sm:px-2",
                  current
                    ? "border-[color:var(--home-highlight)] bg-[var(--home-tint)] text-[color:var(--home-highlight)]"
                    : "border-transparent text-muted hover:border-line-strong hover:bg-surface",
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0 text-[color:var(--home-highlight)]" />
                {t.stageLabels[index]}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <figure data-hue={stages[active].hue} className="home-tone m-3 overflow-hidden rounded-card border border-line bg-surface sm:m-4">
          <div className="home-scene">
            <svg viewBox="0 0 320 240" aria-hidden="true" className="mx-auto block aspect-[4/3] w-full max-w-[24rem]">
              <g key={active} className="home-pipeline-scene"><Scene stage={active} /></g>
            </svg>
          </div>
          <figcaption className="border-t border-line px-4 py-3 text-caption text-muted">{t.caption}</figcaption>
        </figure>
        <div className="flex flex-col items-start justify-center gap-5 px-5 pb-6 sm:p-6 lg:p-10">
          <div
            id={descriptionId}
            aria-live={playing ? "off" : "polite"}
            data-hue={stages[active].hue}
            className="home-tone"
          >
            <div aria-hidden="true" className="mb-4 flex items-center gap-2 text-small font-semibold text-[color:var(--home-highlight)]">
              <StageIcon className="size-5" /> {active + 1} / {stages.length}
            </div>
            <h3 className="text-h3 font-semibold text-ink">{stage.title}</h3>
            <p className="mt-2 max-w-[44ch] text-small text-muted">{stage.text}</p>
          </div>
          <Button variant="secondary" leadingIcon={playing ? <Pause /> : <Play />} onClick={toggle}>
            {playing ? t.pause : t.play}
          </Button>
        </div>
      </div>
    </div>
  );
}
