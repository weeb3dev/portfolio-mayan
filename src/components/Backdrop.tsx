import {
  Component,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const PyramidScene = lazy(() => import("./scene/PyramidScene"));

const smoothstep = (x: number, min: number, max: number) => {
  const t = Math.min(1, Math.max(0, (x - min) / (max - min)));
  return t * t * (3 - 2 * t);
};

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The scene behind the page. Any failure in it swaps to a still and leaves the page alone. */
export function Backdrop() {
  const [supported, setSupported] = useState(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  });
  const fail = useCallback(() => setSupported(false), []);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => {
      const page = window.scrollY / window.innerHeight;
      root.current?.style.setProperty("--veil", String(1 - smoothstep(page, 0.5, 0.9)));
      root.current?.style.setProperty("--reading", String(smoothstep(page, 1.63, 2.28)));
      root.current?.toggleAttribute("data-crossing", page > 0.18 && page < 0.95);
      root.current?.toggleAttribute("data-reading", page > 2.2);
      if (!supported)
        root.current?.style.setProperty("--nightfall", String(smoothstep(page, 0.4, 1.48)));
      root.current?.toggleAttribute("data-panorama", page > 0.82 && page < 1.82);
    };
    refresh();
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [supported]);
  return (
    <div className="canvas-root" ref={root} aria-hidden="true">
      {supported ? (
        <SceneBoundary onFail={fail}>
          <Suspense fallback={null}>
            <PyramidScene onFail={fail} />
          </Suspense>
        </SceneBoundary>
      ) : (
        <div className="temple-poster" />
      )}
    </div>
  );
}
