import { Backdrop } from "./components/Backdrop";
import { ScrollProvider } from "./components/ScrollProvider";
import { Hero } from "./components/Hero";
import { CodexSections } from "./components/CodexSections";
import { ProgressRail } from "./components/ProgressRail";
import "@fontsource/noto-sans-mayan-numerals/400.css";

export default function App() {
  return (
    <ScrollProvider>
      <Backdrop />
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
