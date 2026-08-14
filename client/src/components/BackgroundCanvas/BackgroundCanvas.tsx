import React, { useEffect, useRef } from "react";

import S from "./BackgroundCanvas.styl";

const DPR_CAP = 1.5;
const FRAME_MS = 1000 / 30;
const MIN_SPACING = 34;
const MAX_DOTS = 1600;
const DOT = 2.2;

export default function BackgroundCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let spacing = MIN_SPACING;
    let fill: string | CanvasGradient = "rgba(0, 188, 212, 0.35)";
    let rafId: number | null = null;
    let lastFrame = 0;
    let startTime = performance.now();
    let onScreen = true;
    let pageVisible = !document.hidden;

    const readVar = (name: string, fallback: string) =>
      getComputedStyle(canvas).getPropertyValue(name).trim() || fallback;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = fill;
      ctx.beginPath();

      for (let x = -spacing; x <= width + spacing; x += spacing) {
        for (let y = -spacing; y <= height + spacing; y += spacing) {
          const ox =
            Math.sin(y * 0.006 + t * 0.7) * 6 +
            Math.sin((x + y) * 0.0035 + t * 0.4) * 5;
          const oy =
            Math.sin(x * 0.009 + t * 0.8) * Math.cos(y * 0.006 - t * 0.55) * 12;
          const px = x + ox;
          const py = y + oy;

          ctx.moveTo(px, py - DOT);
          ctx.lineTo(px + DOT, py);
          ctx.lineTo(px, py + DOT);
          ctx.lineTo(px - DOT, py);
          ctx.closePath();
        }
      }

      ctx.fill();
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spacing = Math.max(MIN_SPACING, Math.sqrt((width * height) / MAX_DOTS));

      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(
        0,
        readVar("--active-color-alpha-400", "rgba(0, 188, 212, 0.4)"),
      );
      gradient.addColorStop(
        0.55,
        readVar("--active-color-alpha-100", "rgba(0, 188, 212, 0.1)"),
      );
      gradient.addColorStop(
        1,
        readVar("--accent-color-alpha-100", "rgba(230, 230, 230, 0.1)"),
      );
      fill = gradient;

      if (motionQuery.matches) draw(0);
    };

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const schedule = () => {
      if (rafId === null && onScreen && pageVisible && !motionQuery.matches) {
        rafId = requestAnimationFrame(frame);
      }
    };

    function frame(now: number) {
      rafId = null;
      if (now - lastFrame >= FRAME_MS - 1) {
        lastFrame = now;
        draw((now - startTime) / 1000);
      }
      schedule();
    }

    const update = () => {
      if (onScreen && pageVisible && !motionQuery.matches) schedule();
      else stop();
    };

    const onVisibilityChange = () => {
      pageVisible = !document.hidden;
      update();
    };

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    };

    const onMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        draw(0);
      } else {
        startTime = performance.now();
        update();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0].isIntersecting;
        update();
      },
      { threshold: 0 },
    );
    observer.observe(canvas);

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", onResize);
    motionQuery.addEventListener("change", onMotionChange);

    resize();
    if (motionQuery.matches) draw(0);
    else schedule();

    return () => {
      stop();
      clearTimeout(resizeTimer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={S.canvas} aria-hidden="true" />;
}
