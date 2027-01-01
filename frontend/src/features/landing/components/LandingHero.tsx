import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

import { useTheme } from "@/app/themeContext";
import { useAnimeEntrance } from "@/lib/useAnimeMotion";
import { HERO_COPY, INTRO_BAND_COPY } from "../content";
import { useReducedMotion } from "../hooks";

type LonLatPoint = [number, number];

// Simplified coarse continental outlines in [lonDeg, latDeg] for procedural dot-matrix rendering
const CONTINENT_POLYGONS: readonly (readonly LonLatPoint[])[] = [
  // North America
  [
    [-168, 65], [-145, 70], [-125, 71], [-95, 70], [-78, 62], [-60, 52],
    [-68, 43], [-81, 30], [-92, 29], [-98, 20], [-85, 10], [-79, 8],
    [-93, 15], [-108, 22], [-118, 32], [-125, 48], [-140, 59], [-162, 57],
  ],
  // Greenland
  [[-55, 60], [-42, 60], [-22, 70], [-24, 81], [-50, 82], [-65, 74]],
  // South America
  [
    [-80, 10], [-65, 11], [-48, 0], [-35, -6], [-39, -18], [-48, -28],
    [-62, -41], [-68, -54], [-74, -52], [-73, -36], [-72, -18], [-81, -5],
  ],
  // Europe
  [
    [-10, 36], [5, 39], [16, 38], [26, 40], [32, 47], [42, 55],
    [35, 68], [18, 70], [4, 60], [-6, 57], [-10, 44],
  ],
  // Africa
  [
    [-17, 15], [-12, 28], [-5, 36], [11, 37], [32, 31], [42, 12],
    [51, 11], [41, -3], [40, -16], [34, -26], [20, -35], [14, -22],
    [9, -2], [2, 6], [-10, 5],
  ],
  // Asia
  [
    [32, 42], [48, 42], [58, 25], [68, 23], [77, 8], [88, 22],
    [100, 14], [104, 2], [110, 20], [122, 31], [129, 36], [141, 44],
    [162, 59], [174, 66], [140, 72], [105, 75], [70, 72], [52, 66], [42, 55],
  ],
  // Australia
  [
    [114, -22], [129, -14], [142, -11], [153, -26], [149, -37],
    [138, -36], [126, -33], [115, -34],
  ],
];

function pointInPolygon(lon: number, lat: number, poly: readonly LonLatPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0];
    const yi = poly[i]![1];
    const xj = poly[j]![0];
    const yj = poly[j]![1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isLandCoordinate(lonDeg: number, latDeg: number): boolean {
  for (const poly of CONTINENT_POLYGONS) {
    if (pointInPolygon(lonDeg, latDeg, poly)) return true;
  }
  return false;
}

interface GlobeSample {
  x: number;
  y: number;
  z: number;
  isLand: boolean;
  isRimHub: boolean;
}

function buildDotMatrixEarth(): GlobeSample[] {
  const samples: GlobeSample[] = [];
  const latRows = 46;
  for (let r = 1; r < latRows; r += 1) {
    const v = r / latRows;
    const latRad = (0.5 - v) * Math.PI;
    const latDeg = (latRad * 180) / Math.PI;
    const cosLat = Math.cos(latRad);
    const cols = Math.max(12, Math.round(92 * cosLat));
    for (let c = 0; c < cols; c += 1) {
      const lonDeg = (c / cols) * 360 - 180;
      const lonRad = (lonDeg * Math.PI) / 180;
      const x = cosLat * Math.cos(lonRad);
      const y = Math.sin(latRad);
      const z = cosLat * Math.sin(lonRad);
      const isLand = isLandCoordinate(lonDeg, latDeg);
      const isRimHub = isLand && r % 5 === 0 && c % 7 === 0;
      samples.push({ x, y, z, isLand, isRimHub });
    }
  }
  return samples;
}

const HERO_TELEMETRY_HUD = [
  {
    id: "hud-compat",
    side: "left" as const,
    position: "hidden lg:block lg:absolute lg:left-2 lg:top-[10%] lg:z-20",
    code: "MODEL 01 · PREDICATE LOGIC",
    metric: "27 Compatible Pairs",
    detail: "Exact ABO / RhD antigen lattice with O− universal donor parity",
    accent: "emerald",
    staggerDelay: 0.0,
  },
  {
    id: "hud-clearing",
    side: "right" as const,
    position: "hidden lg:block lg:absolute lg:right-2 lg:top-[10%] lg:z-20",
    code: "MODEL 02 · SIMPLEMINCOSTFLOW",
    metric: "500 / 500 MILP Parity",
    detail: "Local patients served first before cross-hospital clearing routes",
    accent: "crimson",
    staggerDelay: 0.14,
  },
  {
    id: "hud-reciprocity",
    side: "left" as const,
    position: "hidden lg:block lg:absolute lg:left-2 lg:bottom-[14%] lg:z-20",
    code: "MECHANISM M2 · RECIPROCITY",
    metric: "Inflow Cap <= Commitment",
    detail: "Deters unilateral withholding while safeguarding critical reserves",
    accent: "crimson",
    staggerDelay: 0.28,
  },
  {
    id: "hud-game",
    side: "right" as const,
    position: "hidden lg:block lg:absolute lg:right-2 lg:bottom-[14%] lg:z-20",
    code: "MODEL 03 · EQUILIBRIUM SEARCH",
    metric: "3^n = 27 Profiles",
    detail: "Exact pure-strategy Nash outcomes, PoA, PoS & Grim Trigger delta*",
    accent: "emerald",
    staggerDelay: 0.42,
  },
] as const;

const HOSPITAL_PINS = [
  {
    id: "H1",
    name: "H1 · North Metro",
    blood: "O- Surplus (+14u)",
    role: "Universal PRBC donor buffer clearing surplus into Stage 2 network flow.",
    lat: 0.58,
    lon: -1.35,
  },
  {
    id: "H2",
    name: "H2 · Central",
    blood: "A+ Deficit (-6u)",
    role: "Receives ABO-compatible surplus capped by M2 commitment reciprocity.",
    lat: 0.72,
    lon: 0.35,
  },
  {
    id: "H3",
    name: "H3 · Mercy",
    blood: "AB+ Sink (-4u)",
    role: "Universal PRBC recipient absorbing cross-matched network transfers.",
    lat: 0.44,
    lon: 1.95,
  },
] as const;

type HospitalPinId = (typeof HOSPITAL_PINS)[number]["id"];

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export function LandingHero() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const heroCopyRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const introTriggerRef = useRef<HTMLDivElement | null>(null);
  const introWordsRef = useRef<HTMLDivElement | null>(null);

  // Separate Timeline 1 (0..~460px), Timeline 2 (~460px..~1400px), and Coordination Dilemma entrance (0..1)
  const [scrollState, setScrollState] = useState({ p1: 0, p2: 0, intro: 0 });
  const [selectedPinId, setSelectedPinId] = useState<HospitalPinId | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<HospitalPinId | null>(null);
  const [isDraggingGlobe, setIsDraggingGlobe] = useState(false);

  const angleRef = useRef(0.65);
  const tiltRef = useRef(0.28);
  const targetAngleRef = useRef<number | null>(null);
  const velocityRef = useRef({ vx: 0, vy: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastY: number;
    travel: number;
  }>({ active: false, pointerId: -1, lastX: 0, lastY: 0, travel: 0 });
  const hoverCanvasPtRef = useRef<{ x: number; y: number } | null>(null);
  const projectedPinsRef = useRef<{ id: HospitalPinId; px: number; py: number; visible: boolean }[]>([]);
  const selectedPinRef = useRef<HospitalPinId | null>(null);
  const hoveredPinRef = useRef<HospitalPinId | null>(null);
  const redrawFrameRef = useRef<(() => void) | null>(null);

  selectedPinRef.current = selectedPinId;
  hoveredPinRef.current = hoveredPinId;

  const earthSamples = useMemo(() => buildDotMatrixEarth(), []);
  const statementWords = useMemo(() => INTRO_BAND_COPY.statement.split(" "), []);

  useAnimeEntrance(heroCopyRef, "[data-hero-enter]", {
    translateY: [22, 0],
    opacity: [0, 1],
    duration: 760,
  });

  // Exact Enlighten Timeline 1 + Timeline 2 scroll driver with sync smoothing
  useEffect(() => {
    const container = introWordsRef.current;
    const words = container
      ? Array.from(container.querySelectorAll<HTMLElement>("[data-intro-word]"))
      : [];

    if (reducedMotion || typeof window === "undefined") {
      words.forEach((w) => w.style.setProperty("--vl-word-lit", "1"));
      setScrollState({ p1: 0, p2: 0, intro: 1 });
      return;
    }

    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let rafId = 0;

    const applyAtY = (y: number) => {
      const vh = window.innerHeight || 880;
      // Timeline 1: active from y = 0 to ~0.52 * vh (~460px)
      const p1 = Math.min(1, Math.max(0, y / Math.max(360, vh * 0.52)));
      // Timeline 2: active from y ~ 0.52 * vh to ~1.58 * vh (~460px..~1400px)
      const p2Start = vh * 0.52;
      const p2Span = Math.max(540, vh * 1.06);
      const p2 = Math.min(1, Math.max(0, (y - p2Start) / p2Span));

      const trigger = introTriggerRef.current;
      let intro = 1;
      if (trigger) {
        const rect = trigger.getBoundingClientRect();
        intro = Math.min(1, Math.max(0, (vh * 0.96 - rect.top) / Math.max(260, vh * 0.56)));
        if (words.length > 0) {
          const wordProg = Math.min(1, Math.max(0.28, intro * 1.1));
          const total = words.length;
          words.forEach((word, index) => {
            const threshold = index / Math.max(1, total - 1);
            const lit =
              wordProg >= threshold ? 1 : Math.max(0.28, 1 - (threshold - wordProg) * 3.0);
            word.style.setProperty("--vl-word-lit", lit.toFixed(2));
          });
        }
      }

      setScrollState((prev) =>
        Math.abs(prev.p1 - p1) < 0.002 &&
        Math.abs(prev.p2 - p2) < 0.002 &&
        Math.abs(prev.intro - intro) < 0.002
          ? prev
          : { p1, p2, intro },
      );
    };

    const tick = () => {
      targetY = window.scrollY;
      currentY += (targetY - currentY) * 0.24;
      if (Math.abs(targetY - currentY) < 0.4) {
        currentY = targetY;
      }
      applyAtY(currentY);

      if (Math.abs(targetY - currentY) >= 0.4) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyAtY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // High-DPI 60fps dotted continent 3D globe canvas renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent))) {
      return;
    }
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const renderFrame = (rotAngle: number) => {
      const size = 680;
      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const radius = size * 0.44;
      const pointerPt = hoverCanvasPtRef.current;
      const curSelected = selectedPinRef.current;
      const curHovered = hoveredPinRef.current;

      const rimGrad = ctx.createRadialGradient(
        cx,
        cy - radius * 0.36,
        radius * 0.4,
        cx,
        cy,
        radius * 1.12,
      );
      rimGrad.addColorStop(0, isDark ? "rgba(251, 113, 133, 0.22)" : "rgba(180, 35, 58, 0.22)");
      rimGrad.addColorStop(0.58, isDark ? "rgba(225, 29, 72, 0.14)" : "rgba(180, 35, 58, 0.12)");
      rimGrad.addColorStop(0.86, isDark ? "rgba(15, 6, 12, 0.45)" : "rgba(247, 246, 243, 0.0)");
      rimGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(cx, cy - radius * 0.45, radius * 0.1, cx, cy, radius);
      coreGrad.addColorStop(0, isDark ? "#19070d" : "#2f0b16");
      coreGrad.addColorStop(0.7, isDark ? "#090306" : "#18060c");
      coreGrad.addColorStop(1, isDark ? "#000000" : "#0e0407");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      const cosA = Math.cos(rotAngle);
      const sinA = Math.sin(rotAngle);
      const tilt = tiltRef.current;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      for (let i = 0; i < earthSamples.length; i += 1) {
        const pt = earthSamples[i]!;
        const rx = pt.x * cosA - pt.z * sinA;
        const rz = pt.x * sinA + pt.z * cosA;
        const ry = pt.y * cosT - rz * sinT;
        const rzT = pt.y * sinT + rz * cosT;

        if (rzT < -0.08) continue;

        const px = cx + rx * radius;
        const py = cy - ry * radius;
        const facing = Math.max(0, rzT);
        const topLight = Math.max(0, (ry + 0.5) * 0.72);
        const pointerBoost = pointerPt
          ? Math.max(0, 1 - Math.hypot(px - pointerPt.x, py - pointerPt.y) / 115) * 0.65
          : 0;
        const luminance = Math.min(1, facing * 0.75 + topLight * 0.55 + pointerBoost);

        if (pt.isLand) {
          const sq = 2.6 + facing * 2.2 + pointerBoost * 1.4;
          if (pt.isRimHub || luminance > 0.9) {
            ctx.fillStyle = `rgba(255, 228, 232, ${(0.55 + luminance * 0.45).toFixed(2)})`;
          } else {
            const red = 225 + Math.round(luminance * 28);
            const green = 29 + Math.round(luminance * 90);
            const blue = 72 + Math.round(luminance * 74);
            ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${(0.42 + facing * 0.58).toFixed(2)})`;
          }
          ctx.fillRect(px - sq / 2, py - sq / 2, sq, sq);
        } else {
          const sq = 1.6 + facing * 1.1 + pointerBoost * 0.8;
          ctx.fillStyle = `rgba(110, 22, 48, ${(0.12 + luminance * 0.34).toFixed(2)})`;
          ctx.fillRect(px - sq / 2, py - sq / 2, sq, sq);
        }
      }

      const projectedPins = HOSPITAL_PINS.map((pin) => {
        const rLat = Math.cos(pin.lat);
        const x = rLat * Math.cos(pin.lon);
        const y = Math.sin(pin.lat);
        const z = rLat * Math.sin(pin.lon);
        const rx = x * cosA - z * sinA;
        const rz = x * sinA + z * cosA;
        const ry = y * cosT - rz * sinT;
        const rzT = y * sinT + rz * cosT;
        return {
          ...pin,
          px: cx + rx * radius,
          py: cy - ry * radius,
          visible: rzT > 0.02,
        };
      });
      projectedPinsRef.current = projectedPins.map((p) => ({
        id: p.id,
        px: p.px,
        py: p.py,
        visible: p.visible,
      }));

      for (let i = 0; i < projectedPins.length; i += 1) {
        const a = projectedPins[i]!;
        const b = projectedPins[(i + 1) % projectedPins.length]!;
        if (!a.visible && !b.visible) continue;
        const arcActive =
          curSelected === null || a.id === curSelected || b.id === curSelected;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        const midX = (a.px + b.px) / 2;
        const midY = (a.py + b.py) / 2 - 42;
        ctx.quadraticCurveTo(midX, midY, b.px, b.py);
        ctx.strokeStyle = arcActive
          ? i % 2 === 0
            ? "rgba(24, 240, 150, 0.92)"
            : "rgba(255, 228, 232, 0.9)"
          : "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = arcActive ? 2.1 : 1.1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      for (const pin of projectedPins) {
        if (!pin.visible) continue;
        const isFocused = pin.id === curSelected || pin.id === curHovered;
        if (isFocused) {
          ctx.beginPath();
          ctx.arc(pin.px, pin.py, 15, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(24, 240, 150, 0.16)";
          ctx.fill();
          ctx.strokeStyle = "rgba(24, 240, 150, 0.8)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.fillStyle = isFocused ? "#ffffff" : "#18f096";
        ctx.beginPath();
        ctx.arc(pin.px, pin.py, isFocused ? 7 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isFocused ? "#e11d48" : "#ffffff";
        ctx.lineWidth = isFocused ? 2 : 1.5;
        ctx.stroke();

        if (isFocused) {
          ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
          const pillText = `${pin.id} · ${pin.blood}`;
          const textW = ctx.measureText(pillText).width + 16;
          const bx = Math.min(size - textW - 8, Math.max(8, pin.px + 14));
          const by = Math.max(12, pin.py - 14);
          ctx.fillStyle = "rgba(7, 8, 12, 0.92)";
          ctx.fillRect(bx, by, textW, 24);
          ctx.strokeStyle = "rgba(24, 240, 150, 0.7)";
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, textW, 24);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(pillText, bx + 8, by + 15.5);
        }
      }

      const arcGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy);
      arcGrad.addColorStop(0, "rgba(251, 113, 133, 0.05)");
      arcGrad.addColorStop(0.5, "rgba(255, 228, 232, 0.42)");
      arcGrad.addColorStop(1, "rgba(225, 29, 72, 0.05)");
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 1, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    };

    const redrawNow = () => renderFrame(angleRef.current);
    redrawFrameRef.current = redrawNow;
    redrawNow();

    if (reducedMotion || typeof window === "undefined") {
      return () => {
        redrawFrameRef.current = null;
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const animateGlobe = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!dragStateRef.current.active) {
        if (targetAngleRef.current !== null) {
          const diff =
            Math.atan2(
              Math.sin(targetAngleRef.current - angleRef.current),
              Math.cos(targetAngleRef.current - angleRef.current),
            );
          angleRef.current += diff * Math.min(1, dt * 6.5);
          if (Math.abs(diff) < 0.01) {
            targetAngleRef.current = null;
          }
        } else if (Math.abs(velocityRef.current.vx) > 0.0005 || Math.abs(velocityRef.current.vy) > 0.0005) {
          angleRef.current = (angleRef.current + velocityRef.current.vx) % (Math.PI * 2);
          tiltRef.current = Math.min(0.72, Math.max(-0.42, tiltRef.current + velocityRef.current.vy));
          velocityRef.current.vx *= 0.93;
          velocityRef.current.vy *= 0.91;
        } else {
          // Resume gentle auto-rotation unless a hospital node is actively pinned for inspection
          if (selectedPinRef.current === null) {
            angleRef.current = (angleRef.current + dt * 0.22) % (Math.PI * 2);
          }
        }
      }

      renderFrame(angleRef.current);
      rafId = window.requestAnimationFrame(animateGlobe);
    };

    rafId = window.requestAnimationFrame(animateGlobe);
    return () => {
      redrawFrameRef.current = null;
      window.cancelAnimationFrame(rafId);
    };
  }, [earthSamples, isDark, reducedMotion]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 680,
      y: ((clientY - rect.top) / rect.height) * 680,
    };
  };

  const focusHospitalPin = (pinId: HospitalPinId | null) => {
    setSelectedPinId(pinId);
    selectedPinRef.current = pinId;
    if (pinId) {
      const pin = HOSPITAL_PINS.find((p) => p.id === pinId);
      if (pin) {
        // Rotate longitude so sin(lon - angle) -> 0 facing the viewer (+z front when rx = 0, cos(lon - angle) -> +1 via angle = lon - PI/2)
        const target = pin.lon - Math.PI / 2;
        if (reducedMotion) {
          angleRef.current = target;
          redrawFrameRef.current?.();
        } else {
          targetAngleRef.current = target;
        }
      }
    } else {
      targetAngleRef.current = null;
      if (reducedMotion) {
        redrawFrameRef.current?.();
      }
    }
  };

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      travel: 0,
    };
    velocityRef.current = { vx: 0, vy: 0 };
    targetAngleRef.current = null;
    setIsDraggingGlobe(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(event.clientX, event.clientY);
    hoverCanvasPtRef.current = pt;

    if (dragStateRef.current.active) {
      const dx = event.clientX - dragStateRef.current.lastX;
      const dy = event.clientY - dragStateRef.current.lastY;
      dragStateRef.current.lastX = event.clientX;
      dragStateRef.current.lastY = event.clientY;
      dragStateRef.current.travel += Math.hypot(dx, dy);

      const dLon = -dx * 0.0085;
      const dTilt = dy * 0.005;
      angleRef.current = (angleRef.current + dLon) % (Math.PI * 2);
      tiltRef.current = Math.min(0.72, Math.max(-0.42, tiltRef.current + dTilt));
      velocityRef.current = { vx: dLon, vy: dTilt };
      if (reducedMotion) {
        redrawFrameRef.current?.();
      }
      return;
    }

    if (pt) {
      let nearest: HospitalPinId | null = null;
      let bestDist = 30;
      for (const p of projectedPinsRef.current) {
        if (!p.visible) continue;
        const d = Math.hypot(pt.x - p.px, pt.y - p.py);
        if (d < bestDist) {
          bestDist = d;
          nearest = p.id;
        }
      }
      if (nearest !== hoveredPinRef.current) {
        hoveredPinRef.current = nearest;
        setHoveredPinId(nearest);
        if (reducedMotion) {
          redrawFrameRef.current?.();
        }
      }
    }
  };

  const handleCanvasPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return;
    const clickTravel = dragStateRef.current.travel;
    dragStateRef.current.active = false;
    setIsDraggingGlobe(false);
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // ignore if capture was lost
    }

    if (clickTravel < 6 && hoveredPinRef.current) {
      const next = selectedPinRef.current === hoveredPinRef.current ? null : hoveredPinRef.current;
      focusHospitalPin(next);
    }
  };

  const handleCanvasPointerLeave = () => {
    hoverCanvasPtRef.current = null;
    if (hoveredPinRef.current !== null) {
      hoveredPinRef.current = null;
      setHoveredPinId(null);
      if (reducedMotion) {
        redrawFrameRef.current?.();
      }
    }
  };

  const selectedPin = HOSPITAL_PINS.find((p) => p.id === selectedPinId) ?? null;

  const scrollToPlatform = () => {
    const el = document.getElementById("platform");
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  const { p1, p2, intro } = scrollState;
  const p1Ease = easeOutExpo(p1);
  const introEase = easeOutExpo(intro);
  // HUD exit lift + fade during Timeline 2
  const exitProgress = Math.min(1, Math.max(0, (p2 - 0.15) / 0.72));

  // Top copy compresses & fades out on scroll Phase 1
  const topCopyOpacity = reducedMotion ? 1 : Math.max(0, 1 - p1 * 1.15);
  const topCopyScale = reducedMotion ? 1 : 1 - p1 * 0.24;
  const topCopyTY = reducedMotion ? 0 : p1 * -25;

  // Keep the globe solid and prominent in foreground depth until naturally scrolled past
  const globeScale = reducedMotion ? 1 : 1 + 0.14 * p1Ease;
  const globeLiftSvh = reducedMotion ? 0 : -p1Ease * 3;
  const globeOpacity = 1;

  // Coordination Dilemma (.text-intro) scroll-driven glide + scale + sharpen + eyebrow tracking without ever staying dim
  const introBlockY = reducedMotion ? 0 : (1 - introEase) * 42;
  const introBlockScale = reducedMotion ? 1 : 0.93 + 0.07 * introEase;
  const introEyebrowY = reducedMotion ? 0 : (1 - introEase) * 24;
  const introEyebrowTrackingEm = reducedMotion ? 0.18 : 0.32 - 0.14 * introEase;
  const introAccentWidthPx = reducedMotion ? 112 : Math.round(introEase * 112);

  // Initial left/right crimson side aura fades gracefully once user scrolls past initial fold
  const sideAuraOpacity = reducedMotion ? 0.85 : Math.max(0.22, 1 - p1 * 0.78);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="landing-hero-title"
      className="relative overflow-hidden bg-[var(--vl-land-bg)] pt-[calc(var(--vl-land-header-h)+18px)] text-[var(--vl-land-ink)]"
    >
      {/* Initial Flanking Crimson Gradient Auras & Subtle Drifting Telemetry Rails */}
      <div
        aria-hidden="true"
        style={{ opacity: sideAuraOpacity }}
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[860px] overflow-hidden"
      >
        {/* Left Crimson Peripheral Glow */}
        <div
          className="vl-side-aura absolute -left-24 top-16 h-[560px] w-[360px] rounded-full blur-2xl sm:w-[440px]"
          style={{
            background: isDark
              ? "radial-gradient(ellipse at 15% 50%, rgba(225, 29, 72, 0.34), rgba(159, 18, 57, 0.14) 48%, transparent 74%)"
              : "radial-gradient(ellipse at 15% 50%, rgba(180, 35, 58, 0.16), rgba(180, 35, 58, 0.06) 48%, transparent 74%)",
          }}
        />
        {/* Right Crimson Peripheral Glow */}
        <div
          className="vl-side-aura absolute -right-24 top-20 h-[560px] w-[360px] rounded-full blur-2xl sm:w-[440px]"
          style={{
            animationDelay: "-3.2s",
            background: isDark
              ? "radial-gradient(ellipse at 85% 50%, rgba(225, 29, 72, 0.34), rgba(159, 18, 57, 0.14) 48%, transparent 74%)"
              : "radial-gradient(ellipse at 85% 50%, rgba(180, 35, 58, 0.16), rgba(180, 35, 58, 0.06) 48%, transparent 74%)",
          }}
        />

        {/* Left & Right Subtle Architectural Laser Telemetry Rails */}
        <div className="absolute left-[clamp(18px,4.5vw,64px)] top-28 hidden h-[520px] w-px bg-gradient-to-b from-transparent via-[var(--vl-land-crimson)]/40 to-transparent md:block">
          <span className="vl-side-beam-down absolute -left-[1.5px] top-0 block h-24 w-[4px] rounded-full bg-gradient-to-b from-transparent via-[var(--vl-land-crimson-text)] to-transparent shadow-[0_0_16px_color-mix(in_srgb,var(--vl-land-crimson)_70%,transparent)]" />
        </div>
        <div className="absolute left-[clamp(44px,7.5vw,108px)] top-44 hidden h-[380px] w-px bg-gradient-to-b from-transparent via-[var(--vl-land-grid)] to-transparent lg:block">
          <span
            className="vl-side-beam-up absolute -left-[1px] top-0 block h-16 w-[3px] rounded-full bg-gradient-to-t from-transparent via-[var(--vl-land-crimson)]/80 to-transparent"
            style={{ animationDelay: "-2.6s" }}
          />
        </div>

        <div className="absolute right-[clamp(18px,4.5vw,64px)] top-28 hidden h-[520px] w-px bg-gradient-to-b from-transparent via-[var(--vl-land-crimson)]/40 to-transparent md:block">
          <span
            className="vl-side-beam-up absolute -left-[1.5px] top-0 block h-24 w-[4px] rounded-full bg-gradient-to-t from-transparent via-[var(--vl-land-crimson-text)] to-transparent shadow-[0_0_16px_color-mix(in_srgb,var(--vl-land-crimson)_70%,transparent)]"
            style={{ animationDelay: "-1.4s" }}
          />
        </div>
        <div className="absolute right-[clamp(44px,7.5vw,108px)] top-44 hidden h-[380px] w-px bg-gradient-to-b from-transparent via-[var(--vl-land-grid)] to-transparent lg:block">
          <span
            className="vl-side-beam-down absolute -left-[1px] top-0 block h-16 w-[3px] rounded-full bg-gradient-to-b from-transparent via-[var(--vl-land-emerald-text)]/70 to-transparent"
            style={{ animationDelay: "-4.1s" }}
          />
        </div>
      </div>

      {/* Top Centered Hero Headline, Larger Subcopy, and Primary Button */}
      <div className="vl-land-frame relative z-20 pt-14 sm:pt-20 lg:pt-24">
        <div
          ref={heroCopyRef}
          style={{
            opacity: topCopyOpacity,
            transform: `translate3d(0, ${topCopyTY}%, 0) scale(${topCopyScale})`,
          }}
          className="mx-auto flex max-w-4xl flex-col items-center text-center will-change-transform"
        >
          <div
            data-hero-enter
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] px-4 py-1.5 font-mono text-xs uppercase tracking-[0.16em] text-[var(--vl-land-ink-secondary)] shadow-[var(--vl-shadow-xs)]"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--vl-land-crimson)]" aria-hidden="true" />
            <span>{HERO_COPY.badge}</span>
          </div>

          <h1
            id="landing-hero-title"
            data-hero-enter
            className="text-balance text-[clamp(2.6rem,6.6vw,5.15rem)] font-medium leading-[1.02] tracking-[-0.04em] text-[var(--vl-land-ink)]"
          >
            {HERO_COPY.headlineLine1}
            <br />
            <span className="text-[var(--vl-land-crimson-text)]">{HERO_COPY.headlineLine2}</span>
          </h1>

          <p
            data-hero-enter
            className="mt-6 max-w-2xl text-balance text-lg leading-relaxed text-[var(--vl-land-ink-secondary)] sm:text-xl"
          >
            {HERO_COPY.subtext}
          </p>

          <div data-hero-enter className="mt-9">
            <button type="button" onClick={scrollToPlatform} className="vl-land-btn-primary">
              <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
              <span>{HERO_COPY.ctaLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Giant Enlighten-Scale Dotted Continent Globe + Staggered Scroll Telemetry HUD */}
      <div className="relative z-30 mx-auto mt-8 max-w-[1296px] px-4 sm:mt-10">
        <div className="relative mx-auto flex min-h-[420px] items-center justify-center sm:min-h-[680px]">
          {/* Giant 680px Interactive Revolving Pixel-Grid Earth Sphere */}
          <div
            data-testid="landing-hero-network"
            data-motion={reducedMotion ? "reduced" : "animated"}
            role="region"
            aria-label="Interactive revolving blood-sharing hospital network globe with H1, H2, and H3 exchange routes"
            style={{
              transform: reducedMotion
                ? undefined
                : `translate3d(0, ${globeLiftSvh}svh, 0) scale(${globeScale.toFixed(3)})`,
              opacity: globeOpacity,
            }}
            className="relative z-30 mx-auto flex w-[min(92vw,680px)] shrink-0 items-center justify-center aspect-square will-change-transform"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerLeave}
              className={`h-full w-full select-none touch-pan-y ${
                isDraggingGlobe
                  ? "cursor-grabbing"
                  : hoveredPinId
                    ? "cursor-pointer"
                    : "cursor-grab"
              }`}
              aria-label="Drag to rotate globe or click a hospital node to inspect routes"
            />
          </div>

          {/* 4 Beautiful Staggered Kinetic Telemetry Cards Flanking the Rotating Globe */}
          {HERO_TELEMETRY_HUD.map((hud) => {
            const rawPhase = Math.min(1, Math.max(0, (p1 - hud.staggerDelay * 0.55) / 0.55));
            const easedEnter = easeOutExpo(rawPhase);
            // Smooth exit during Phase 2 scroll-off
            const opacityVal = reducedMotion ? 1 : easedEnter * (1 - exitProgress);
            const slideDir = hud.side === "left" ? -1 : 1;
            const translateX = reducedMotion ? 0 : (1 - easedEnter) * 64 * slideDir;
            const translateY = reducedMotion ? 0 : (1 - easedEnter) * 28 - exitProgress * 32;
            const scaleVal = reducedMotion ? 1 : 0.88 + easedEnter * 0.12;
            const blurPx = reducedMotion ? 0 : (1 - easedEnter) * 8;
            const lineWidthPct = reducedMotion ? 100 : Math.round(easedEnter * 100);

            return (
              <figure
                key={hud.id}
                style={{
                  opacity: opacityVal,
                  transform: `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0) scale(${scaleVal.toFixed(3)})`,
                  filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : "none",
                  backgroundColor: "var(--vl-land-hud-bg)",
                  boxShadow: "var(--vl-land-hud-shadow)",
                }}
                className={`${hud.position} w-76 overflow-hidden rounded-2xl border border-[var(--vl-land-grid-strong)] p-5 backdrop-blur-xl transition-colors duration-200 hover:border-[var(--vl-land-crimson)] will-change-transform`}
              >
                {/* Top animated scroll-lock indicator beam */}
                <span
                  aria-hidden="true"
                  style={{ width: `${lineWidthPct}%` }}
                  className={`absolute left-0 top-0 block h-[2px] ${
                    hud.accent === "emerald"
                      ? "bg-gradient-to-r from-[var(--vl-land-emerald)] to-[var(--vl-land-emerald-text)]"
                      : "bg-gradient-to-r from-[var(--vl-land-crimson)] to-[var(--vl-land-crimson-text)]"
                  }`}
                />
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                  <span
                    className={
                      hud.accent === "emerald"
                        ? "text-[var(--vl-land-emerald-text)]"
                        : "text-[var(--vl-land-crimson-text)]"
                    }
                  >
                    {hud.code}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      hud.accent === "emerald"
                        ? "bg-[var(--vl-land-emerald-text)] shadow-[0_0_10px_var(--vl-land-emerald)]"
                        : "bg-[var(--vl-land-crimson)] shadow-[0_0_10px_var(--vl-land-crimson)]"
                    }`}
                  />
                </div>
                <figcaption className="mt-2.5 text-xl font-semibold tracking-[-0.02em] text-[var(--vl-land-ink)]">
                  {hud.metric}
                </figcaption>
                <p className="mt-1.5 text-sm leading-snug text-[var(--vl-land-ink-secondary)]">
                  {hud.detail}
                </p>
              </figure>
            );
          })}
        </div>

        {/* Interactive Hospital Globe Focus Bar (Drag + Click-to-Inspect) */}
        <div className="relative z-30 mx-auto mt-4 flex max-w-2xl flex-col items-center gap-3 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              aria-pressed={selectedPinId === null}
              onClick={() => focusHospitalPin(null)}
              className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                selectedPinId === null
                  ? "border-[var(--vl-land-crimson)] bg-[var(--vl-land-crimson)] text-[var(--vl-land-on-crimson)]"
                  : "border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)]"
              }`}
            >
              All Routes
            </button>
            {HOSPITAL_PINS.map((pin) => {
              const isSelected = selectedPinId === pin.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => focusHospitalPin(isSelected ? null : pin.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                    isSelected
                      ? "border-[var(--vl-land-emerald)] bg-[var(--vl-land-surface-elevated)] text-[var(--vl-land-ink)] ring-1 ring-[var(--vl-land-emerald)]"
                      : "border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] text-[var(--vl-land-ink-secondary)] hover:border-[var(--vl-land-crimson)] hover:text-[var(--vl-land-ink)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      isSelected ? "bg-[var(--vl-land-emerald-text)]" : "bg-[var(--vl-land-crimson)]"
                    }`}
                  />
                  <span>{pin.name}</span>
                </button>
              );
            })}
          </div>

          <div
            aria-live="polite"
            className="rounded-xl border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] px-4 py-2 text-xs text-[var(--vl-land-ink-secondary)]"
          >
            {selectedPin ? (
              <span>
                <strong className="font-mono text-[var(--vl-land-ink)]">{selectedPin.name}</strong>{" "}
                <span className="text-[var(--vl-land-emerald-text)]">({selectedPin.blood})</span> —{" "}
                {selectedPin.role}
              </span>
            ) : (
              <span>Drag the globe to spin in 3D or click a hospital node to inspect its PRBC flow role.</span>
            )}
          </div>
        </div>

        {/* Clean Responsive Telemetry Strip for <lg screens */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
          {HERO_TELEMETRY_HUD.map((hud) => (
            <div
              key={hud.id}
              className="rounded-xl border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] p-4"
            >
              <div
                className={`font-mono text-[11px] uppercase tracking-[0.14em] ${
                  hud.accent === "emerald"
                    ? "text-[var(--vl-land-emerald-text)]"
                    : "text-[var(--vl-land-crimson-text)]"
                }`}
              >
                {hud.code}
              </div>
              <div className="mt-1.5 text-lg font-semibold text-[var(--vl-land-ink)]">
                {hud.metric}
              </div>
              <p className="mt-1 text-sm text-[var(--vl-land-ink-secondary)]">{hud.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Scroll-Driven Text Intro Band + Bottom Stepped Pixel Horizon */}
      <div
        ref={introTriggerRef}
        className="text-intro relative z-30 mt-4 flex min-h-[54vh] flex-col justify-between border-t border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] pt-16 sm:min-h-[60vh] sm:pt-24"
      >
        <div
          style={{
            transform: `translate3d(0, ${introBlockY.toFixed(1)}px, 0) scale(${introBlockScale.toFixed(3)})`,
          }}
          className="vl-land-frame relative z-10 max-w-4xl pb-20 text-center will-change-transform"
        >
          <div
            style={{
              transform: `translate3d(0, ${introEyebrowY.toFixed(1)}px, 0)`,
              letterSpacing: `${introEyebrowTrackingEm.toFixed(3)}em`,
            }}
            className="mb-4 font-mono text-xs uppercase text-[var(--vl-land-crimson-text)] will-change-transform"
          >
            + THE COORDINATION DILEMMA
          </div>
          <div
            aria-hidden="true"
            style={{ width: `${introAccentWidthPx}px` }}
            className="mx-auto mb-6 h-[2px] bg-gradient-to-r from-[var(--vl-land-crimson)] via-[var(--vl-land-crimson-text)] to-[var(--vl-land-emerald-text)]"
          />
          <div
            ref={introWordsRef}
            className="text-balance text-[clamp(1.85rem,4vw,3.35rem)] font-medium leading-[1.15] tracking-[-0.032em]"
          >
            {statementWords.map((word, idx) => (
              <span key={idx} data-intro-word className="vl-land-text-intro-word inline-block">
                {word}
                {idx < statementWords.length - 1 ? "\u00A0" : ""}
              </span>
            ))}
          </div>
        </div>

        {/* Stepped Pixel Horizon Flare along the bottom edge */}
        <div
          aria-hidden="true"
          style={{
            transform: reducedMotion
              ? undefined
              : `translate3d(0, ${((1 - introEase) * 20).toFixed(1)}px, 0) scaleY(${(0.6 + 0.4 * introEase).toFixed(3)})`,
            opacity: reducedMotion ? 1 : 0.65 + 0.35 * introEase,
          }}
          className="vl-pixel-horizon h-24 w-full origin-bottom sm:h-32"
        />
      </div>
    </section>
  );
}
