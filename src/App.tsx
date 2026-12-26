import { lazy, Suspense } from "react";
import { ScrollProvider } from "./components/ScrollProvider";
import { Hero } from "./components/Hero";
import { CodexSections } from "./components/CodexSections";
import { ProgressRail } from "./components/ProgressRail";
import "@fontsource/noto-sans-mayan-numerals/400.css";

const CalendarScene = lazy(() =>
  import("./components/scene/CalendarScene").then((m) => ({
    default: m.CalendarScene,
  })),
);

export default function App() {
  return (
    <ScrollProvider>
      <Suspense fallback={null}>
        <CalendarScene />
      </Suspense>
      <div className="noise" />
      <header className="topbar">
        <a className="brand-mark" href="#top">
          AJ
        </a>
        <nav className="topbar-links">
          <a href="#story">Story</a>
          <a href="#work">Work</a>
          <a href="#experience">Experience</a>
          <a href="#education">Education</a>
          <a href="#media">Media</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>
      <ProgressRail />
      <main className="site">
        <Hero />
        {/* Spacer so the sky/pyramid keep the stage while you scroll into night */}
        <div style={{ height: "140vh" }} aria-hidden="true" />
        <CodexSections />
      </main>
    </ScrollProvider>
  );
}
