import { MoonStar, Sparkles } from "lucide-react";
import CheckInExperience from "../check-in-experience";

export default function CheckInPage() {
  return (
    <main className="page-content">
      <section className="welcome-section" aria-labelledby="welcome-heading">
        <div className="welcome-copy">
          <p className="eyebrow">
            <MoonStar size={15} strokeWidth={1.8} aria-hidden="true" />
            YOUR SPACE TO PAUSE
          </p>
          <h1 id="welcome-heading">Welcome back to stillness</h1>
          <p className="welcome-description">
            There&apos;s no right way to feel. Take a gentle moment to check in
            with yourself.
          </p>
        </div>
        <div className="evening-note">
          <span className="evening-note-icon" aria-hidden="true">
            <Sparkles size={17} strokeWidth={1.7} />
          </span>
          <span>A little space, just for you</span>
        </div>
      </section>

      <CheckInExperience />

      <p className="closing-note">
        You don&apos;t have to figure everything out tonight.
      </p>
    </main>
  );
}
