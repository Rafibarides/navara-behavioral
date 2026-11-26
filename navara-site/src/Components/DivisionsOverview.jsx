import { useEffect } from "react";
import { Link } from "react-router-dom";
import NavBarMenu from "./NavBarMenu";
import FooterSection from "./Sections/FooterSection";
import "./DivisionsOverview.css";

export const DIVISIONS = [
  {
    id: "behavior-support",
    title: "Behavior Support",
    to: "/divisions/behavior-support",
    logo: "/assets/service-logos/div-behavior-support.png",
    services: [
      { name: "Behavior Method", to: "/services/behavior-method" },
      { name: "Direct ABA", to: "/services/direct-aba" },
      { name: "Behavioral Consulting", to: "/services/consulting" },
    ],
  },
  {
    id: "pathways",
    title: "Pathways",
    to: "/pathways",
    logo: "/assets/service-logos/div-pathways.png",
    blurb: "Exam preparation, training, and professional development.",
    services: [
      { name: "RBT Exam Prep", to: "/pathways/rbt" },
      { name: "BCBA Exam Prep", to: "/pathways/bcba" },
    ],
  },
  {
    id: "academy",
    title: "Academy",
    to: "/academy",
    logo: "/assets/service-logos/div-academy.png",
    blurb: "Professional development for RBTs, BCBAs and agencies.",
    services: [{ name: "Founding waitlist", to: "/academy" }],
  },
];

export default function DivisionsOverview() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <>
      <NavBarMenu isDarkMode={false} forceSolidPill />
      <main className="divisions" style={{ paddingTop: 72 }}>
        <section className="divisions-hero">
          <h1>Divisions</h1>
        </section>
        <div className="divisions-grid">
          {DIVISIONS.map((d) => (
            <article key={d.id} id={d.id} className="divisions-card">
              <div className="divisions-body">
                <Link to={d.to} className="divisions-head" aria-label={d.title}>
                  <img className="divisions-mark" src={d.logo} alt="" />
                  <h2>{d.title}</h2>
                </Link>
                {d.blurb && <p>{d.blurb}</p>}
                <ul>
                  {d.services.map((s) => (
                    <li key={s.name}><Link to={s.to}>{s.name}</Link></li>
                  ))}
                </ul>
                <Link to={d.to} className="divisions-go">Explore {d.title} &rarr;</Link>
              </div>
            </article>
          ))}
        </div>
      </main>
      <FooterSection isDarkMode={false} />
    </>
  );
}
