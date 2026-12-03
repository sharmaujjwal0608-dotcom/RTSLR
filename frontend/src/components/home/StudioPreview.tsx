"use client";

import { useEffect, useRef } from "react";
import "./studio-preview.css";

const WIDTH = 1374;
const HEIGHT = 645;
const HOVER_RADIUS = 100;
const HAND_SCALE = 0.98 * 0.8;

export function StudioPreview() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const hero = canvas.closest("section");
    const ctx = canvas.getContext("2d");
    if (!ctx || !hero) return;
    const abort = new AbortController();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let points = new Uint16Array(0);
    let frame = 0;
    let strength = 0;
    let active = false;
    let x = 0;
    let y = 0;
    function draw() {
      const context = ctx!;
      frame = 0;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(3, Math.max(2, devicePixelRatio));
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, w, h);
      const scale = Math.min(w / WIDTH, h / HEIGHT) * HAND_SCALE;
      const left = (w - WIDTH * scale) / 2, top = (h - HEIGHT * scale) / 2;
      const target = active && !motion.matches ? 1 : 0;
      strength += (target - strength) * 0.22;
      context.fillStyle = "#c8fbff";
      for (let i = 0; i < points.length; i += 3) {
        let px = left + points[i] * scale, py = top + points[i + 1] * scale;
        const dx = px - x, dy = py - y, d2 = dx * dx + dy * dy;
        if (strength > 0.005 && d2 < HOVER_RADIUS * HOVER_RADIUS) {
          const distance = Math.sqrt(d2);
          const push = 5 * strength * (1 - distance / HOVER_RADIUS) ** 2 / Math.max(distance, 1);
          px += dx * push;
          py += dy * push;
        }
        const light = points[i + 2] / 255;
        context.globalAlpha = Math.min(1, light * 1.65);
        const size = Math.max(0.65, scale * (1.3 + 2.6 * light));
        const pixelSize = Math.max(1, Math.round(size * ratio)) / ratio;
        context.fillRect(Math.round(px * ratio) / ratio, Math.round(py * ratio) / ratio, pixelSize, pixelSize);
      }
      if (Math.abs(target - strength) > 0.005) schedule();
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      x = event.clientX - rect.left;
      y = event.clientY - rect.top;
      active = true;
      schedule();
    }
    function leave() { active = false; schedule(); }
    const resize = new ResizeObserver(schedule);
    resize.observe(canvas);
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", leave);
    motion.addEventListener("change", schedule);
    fetch("/hand-field.bin", { signal: abort.signal }).then(response => {
      if (!response.ok) throw new Error("Hand artwork unavailable");
      return response.arrayBuffer();
    }).then(bytes => {
      if (!abort.signal.aborted) { points = new Uint16Array(bytes); schedule(); }
    }).catch(() => {});
    return () => {
      abort.abort();
      cancelAnimationFrame(frame);
      resize.disconnect();
      motion.removeEventListener("change", schedule);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <div className="rts-preview-stage" aria-hidden="true"><canvas ref={ref} className="rts-preview-hand" /></div>;
}
