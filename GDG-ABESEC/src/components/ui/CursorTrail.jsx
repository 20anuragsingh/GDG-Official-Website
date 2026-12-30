import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const RING_DEFAULT = 32;
const RING_PAD = 10;

export default function CursorTrail({ legacy = false }) {
  const [isDesktop, setIsDesktop] = useState(false);
  const cursorRef = useRef(null);
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const checkDevice = () => setIsDesktop(pointer.matches);
    checkDevice();
    pointer.addEventListener("change", checkDevice);
    return () => pointer.removeEventListener("change", checkDevice);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    if (legacy) document.documentElement.classList.add("legacy-cursor-ready");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const position = {
      x: -100,
      y: -100,
      ringX: -100,
      ringY: -100,
      dotX: -100,
      dotY: -100,
      w: RING_DEFAULT,
      h: RING_DEFAULT,
    };
    let frame;
    let lockElement = null;
    let interactive = false;
    let label = "";

    const updateTarget = (target) => {
      if (!(target instanceof Element)) return;
      lockElement = target.closest("[data-cursor-lock]");
      interactive = Boolean(target.closest("a, button, [role='button']"));
      const nextLabel =
        target.closest("[data-cursor-label]")?.dataset.cursorLabel ?? "";
      if (nextLabel !== label) {
        label = nextLabel;
        labelRef.current.textContent = label;
        labelRef.current.style.opacity = label ? "1" : "0";
        ringRef.current.style.backgroundColor = label
          ? "#141414"
          : "transparent";
        dotRef.current.style.opacity = label ? "0" : "1";
      }
    };
    const wake = () => {
      if (frame === undefined) frame = requestAnimationFrame(loop);
    };
    function loop() {
      frame = undefined;
      // Dock items grow and stretch into pills on hover, so measure every frame.
      const rect = lockElement?.isConnected
        ? lockElement.getBoundingClientRect()
        : null;
      const locked = Boolean(rect);
      const targetX = locked ? rect.left + rect.width / 2 : position.x;
      const targetY = locked ? rect.top + rect.height / 2 : position.y;
      const freeSize = label ? 64 : interactive ? 40 : RING_DEFAULT;
      const targetW = locked ? rect.width + RING_PAD : freeSize;
      const targetH = locked ? rect.height + RING_PAD : freeSize;
      const ringLerp = reducedMotion.matches ? 1 : locked ? 0.28 : 0.18;
      const dotLerp = reducedMotion.matches ? 1 : locked ? 0.35 : 0.3;
      position.ringX += (targetX - position.ringX) * ringLerp;
      position.ringY += (targetY - position.ringY) * ringLerp;
      position.dotX += (targetX - position.dotX) * dotLerp;
      position.dotY += (targetY - position.dotY) * dotLerp;
      const sizeLerp = reducedMotion.matches ? 1 : 0.22;
      position.w += (targetW - position.w) * sizeLerp;
      position.h += (targetH - position.h) * sizeLerp;
      const dx = position.dotX - position.ringX;
      const dy = position.dotY - position.ringY;
      const distance = Math.hypot(dx, dy);
      if (distance > 30) {
        position.dotX = position.ringX + (dx * 30) / distance;
        position.dotY = position.ringY + (dy * 30) / distance;
      }
      if (locked) dotRef.current.style.opacity = "0"; // keep the dot off the label
      cursorRef.current.style.transform = `translate3d(${position.ringX}px, ${position.ringY}px, 0)`;
      // width/height, not scale(): scale can't make a pill and thickens the border
      ringRef.current.style.width = `${position.w}px`;
      ringRef.current.style.height = `${position.h}px`;
      dotRef.current.style.transform = `translate3d(${position.dotX}px, ${position.dotY}px, 0) translate(-50%, -50%)`;
      const remaining =
        Math.abs(targetX - position.ringX) +
        Math.abs(targetY - position.ringY) +
        Math.abs(targetX - position.dotX) +
        Math.abs(targetY - position.dotY) +
        Math.abs(targetW - position.w) +
        Math.abs(targetH - position.h);
      if (locked || remaining > 0.1) wake();
    }
    const handleMove = (event) => {
      if (event.pointerType === "touch") return;
      position.x = event.clientX;
      position.y = event.clientY;
      updateTarget(event.target);
      cursorRef.current.style.opacity = "1";
      dotRef.current.style.opacity = label ? "0" : "1";
      wake();
    };
    const refreshTarget = () => {
      updateTarget(document.elementFromPoint(position.x, position.y));
      wake();
    };
    const hide = () => {
      lockElement = null; // lets the animation loop stop
      cursorRef.current.style.opacity = "0";
      dotRef.current.style.opacity = "0";
    };
    window.addEventListener("pointermove", handleMove, { capture: true });
    window.addEventListener("scroll", refreshTarget, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", refreshTarget);
    window.addEventListener("blur", hide);
    document.documentElement.addEventListener("pointerleave", hide);
    return () => {
      if (legacy) document.documentElement.classList.remove("legacy-cursor-ready");
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handleMove, { capture: true });
      window.removeEventListener("scroll", refreshTarget, { capture: true });
      window.removeEventListener("resize", refreshTarget);
      window.removeEventListener("blur", hide);
      document.documentElement.removeEventListener("pointerleave", hide);
    };
  }, [isDesktop, legacy]);

  // Native cursors stay enabled, including before mount and on coarse pointers.
  if (!isDesktop) return null;
  return createPortal(
    <>
      <div
        ref={cursorRef}
        data-site-cursor
        aria-hidden="true"
        className="pointer-events-none fixed z-[9999]"
        style={{
          left: 0,
          top: 0,
          opacity: 0,
          transform: "translate3d(-100px, -100px, 0)",
          willChange: "transform",
          filter: legacy ? "none" : "drop-shadow(0px 6px 10px rgba(255, 215, 0, 0.5))",
        }}
      >
        <div
          ref={ringRef}
          className="absolute border-[2px] border-[#7db7ff] rounded-full"
          style={{
            width: RING_DEFAULT,
            height: RING_DEFAULT,
            ...(legacy ? { borderColor: "var(--pastel-blue)", transition: "background-color .35s cubic-bezier(.22,1,.36,1)" } : {}),
            transform: "translate(-50%, -50%)",
          }}
        />
        <span
          ref={labelRef}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            transform: "translate(-50%, -50%)",
            color: legacy ? "var(--pastel-blue)" : "#a6cfff",
            font: "500 11px monospace",
            letterSpacing: ".08em",
            opacity: 0,
          }}
        />
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed z-[9999]"
        style={{
          left: 0,
          top: 0,
          opacity: 0,
          transform: "translate3d(-100px, -100px, 0)",
          willChange: "transform",
        }}
      >
        <div className="w-[5px] h-[5px] bg-[#a6cfff] rounded-full" style={legacy ? { background: "var(--pastel-blue)" } : undefined} />
      </div>
    </>,
    document.body,
  );
}
