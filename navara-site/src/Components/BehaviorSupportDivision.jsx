import { useEffect } from "react";
import { Link } from "react-router-dom";
import NavBarMenu from "./NavBarMenu";
import FooterSection from "./Sections/FooterSection";
import "./DivisionsOverview.css";
import "./BehaviorSupportDivision.css";

const SERVICES = [
  {
    name: "Behavior Method",
    to: "/services/behavior-method",
    text: "A 12-week individual parent-training program built on Connection, Clarity, Control and Carryover.",
  },
  {
    name: "Direct ABA",
    to: "/services/direct-aba",
    text: "Private Direct ABA with sessions led by a Board Certified Behavior Analyst and a plan individualized to your child and family.",
  },
  {
    name: "Behavioral Consulting",
    to: "/services/consulting",
    text: "Focused behavioral guidance for families and professionals. A 45-minute Behavioral Consultation with a BCBA for $150.",
  },
];

export default function BehaviorSupportDivision() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <>
      <NavBarMenu isDarkMode={false} forceSolidPill />
      <main className="divisions bsd" style={{ paddingTop: 72 }}>
        <section className="bsd-hero">
          <p className="bsd-crumb"><Link to="/divisions">Divisions</Link> / Behavior Support</p>
          <h1>Behavior Support</h1>
        </section>
        <div className="bsd-grid">
          {SERVICES.map((s) => (
            <article key={s.name} className="divisions-card bsd-card">
              <div className="divisions-body">
                <h2><Link to={s.to}>{s.name}</Link></h2>
                <p>{s.text}</p>
                <Link to={s.to} className="divisions-go">Learn more &rarr;</Link>
              </div>
            </article>
          ))}
        </div>
        <div className="bsd-cta">
          <a href="https://calendly.com/navarabehavioralgroup-info/free-15-minute-consultation" target="_blank" rel="noopener noreferrer">
            Book a free 15-minute consultation
          </a>
        </div>
      </main>
      <FooterSection isDarkMode={false} />
    </>
  );
}
