import { useState } from "react";
import "./AcademyPage.css";

import NavBarMenu from "./NavBarMenu";
import FooterSection from "./Sections/FooterSection";

// PREVIEW ONLY: the waitlist is NOT connected to any destination yet.
// Set this to a real Formspree endpoint (https://formspree.io/f/<id>) once chosen.
const WAITLIST_ENDPOINT = "";

const ROLES = [
  "RBT",
  "BCBA",
  "BCaBA",
  "Clinical director / agency leader",
  "Student / trainee",
  "Other",
];

const COLLECTIONS = [
  {
    tag: "For RBTs",
    title: "The Exceptional RBT",
    blurb:
      "A 12-hour professional development series on the things that make a session go well: rapport and assent, clean data, caregiver communication, handling challenging behavior, and using feedback.",
    items: [
      "Building rapport and honoring assent",
      "Data collection and integrity",
      "Professionalism and caregiver communication",
      "Responding to challenging behavior",
      "Receiving and implementing feedback",
      "Ethical decision-making for RBTs",
    ],
  },
  {
    tag: "For BCBAs",
    title: "Ethics in the Real World",
    blurb:
      "Not a Code review. Real dilemmas: corporate pressure, billing integrity, scope of competence, and families who want something you can't ethically give.",
    items: [
      "When clinical judgment meets corporate pressure",
      "Everyday ethical dilemmas in ABA practice",
    ],
  },
  {
    tag: "For BCBAs",
    title: "The Art of Supervision",
    blurb:
      "How to build RBTs who are competent and confident, and how to give feedback that actually changes behavior.",
    items: [
      "Developing competent and confident RBTs",
      "The behavioral science of effective feedback",
    ],
  },
];

const FAQS = [
  {
    q: "When does Navara Academy launch?",
    a: "We're targeting 2027. Everyone on the waitlist hears first and gets founding-member pricing.",
  },
  {
    q: "Will these courses count toward my recertification?",
    a: "That's the plan. Courses will be offered for credit once Navara Behavioral Group's ACE Provider authorization is in place. We'll tell you exactly what each course qualifies for before you buy.",
  },
  {
    q: "Is this part of Pathways?",
    a: "They're sister programs under Navara. Pathways helps you pass your exam; Academy keeps you growing after it. One Navara account will work for both.",
  },
  {
    q: "Can my agency enroll our whole team?",
    a: "Yes. We're building agency accounts with bulk enrollment and completion tracking. Choose “Clinical director / agency leader” on the form and we'll reach out.",
  },
];

export default function AcademyPage({ isDarkMode = false }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "",
    agency_size: "",
    "bot-field": "",
  });
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [openFaq, setOpenFaq] = useState(null);

  const isAgency = form.role === "Clinical director / agency leader";

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!WAITLIST_ENDPOINT) return;
    setStatus("sending");
    try {
      const res = await fetch(WAITLIST_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...form, _gotcha: form["bot-field"] }),
      });
      if (!res.ok) throw new Error("Bad response");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  const scrollToWaitlist = () =>
    document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
    <NavBarMenu isDarkMode={false} forceSolidPill />
    <main className="academy" style={{ paddingTop: 72 }}>
      {/* HERO */}
      <section className="academy-hero">
        <div className="academy-wrap">
          <div className="academy-lockup">
            <div className="academy-logo">
              <img src="/assets/service-logos/academy.png" alt="Navara Academy" />
            </div>
          </div>
          <span className="academy-pill">Launching 2027 · Join the founding waitlist</span>
          <h1>
            Continuing education that makes you a <em>better clinician</em>,
            not just a recertified one.
          </h1>
          <p className="academy-lede">
            Practical, clinically grounded professional development for RBTs,
            BCBAs, and the agencies that train them. Built by working
            clinicians, for working clinicians.
          </p>
          <div className="academy-ctas">
            <button className="academy-btn primary" onClick={scrollToWaitlist}>
              Join the waitlist
            </button>
            <a className="academy-btn ghost" href="#collections">
              See what's coming
            </a>
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="academy-section">
        <div className="academy-wrap">
          <h2>Who it's for</h2>
          <div className="academy-grid three">
            <div className="academy-card">
              <h3>RBTs</h3>
              <p>
                Professional development that actually helps in session, not
                another slideshow you click through to get a certificate.
              </p>
            </div>
            <div className="academy-card">
              <h3>BCBAs</h3>
              <p>
                Ethics, supervision, and advanced clinical topics, taught
                through the situations you deal with every week.
              </p>
            </div>
            <div className="academy-card">
              <h3>Agencies</h3>
              <p>
                A ready-made development program for your whole team, with
                enrollment and completion tracking in one place.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* WHY DIFFERENT */}
      <section className="academy-section tinted">
        <div className="academy-wrap">
          <h2>What makes it different</h2>
          <div className="academy-grid two">
            <div className="academy-point">
              <span className="academy-num">01</span>
              <div>
                <h3>Real cases, not theory</h3>
                <p>
                  Every course is built around real clinical situations: the
                  messy session, the tough parent conversation, the
                  supervision moment that didn't land.
                </p>
              </div>
            </div>
            <div className="academy-point">
              <span className="academy-num">02</span>
              <div>
                <h3>Practice, not just watching</h3>
                <p>
                  We're building interactive practice scenarios where you
                  respond to realistic situations instead of passively
                  watching slides.
                </p>
              </div>
            </div>
            <div className="academy-point">
              <span className="academy-num">03</span>
              <div>
                <h3>Taught by people in the field</h3>
                <p>
                  Instructors are practicing clinicians and educators who do
                  this work every day.
                </p>
              </div>
            </div>
            <div className="academy-point">
              <span className="academy-num">04</span>
              <div>
                <h3>One account, your whole career</h3>
                <p>
                  Pathways gets you certified. Academy keeps you growing. Same
                  Navara account, same dashboard.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COLLECTIONS */}
      <section className="academy-section" id="collections">
        <div className="academy-wrap">
          <h2>Our first collections</h2>
          <p className="academy-sub">In development for launch.</p>
          <div className="academy-grid three">
            {COLLECTIONS.map((c) => (
              <article className="academy-collection" key={c.title}>
                <span className="academy-tag">{c.tag}</span>
                <h3>{c.title}</h3>
                <p>{c.blurb}</p>
                <ul>
                  {c.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FOUNDER NOTE */}
      <section className="academy-section tinted">
        <div className="academy-wrap narrow">
          <h2>Why I'm building this</h2>
          <p className="academy-quote">
            I've trained a lot of RBTs and supervised a lot of BCBAs, and the
            biggest gap I see isn't knowledge. It's the jump from knowing
            something to doing it well with a real kid and a real family in
            front of you. Most CE doesn't touch that. Navara Academy is my
            attempt to fix it. 💙
          </p>
          <p className="academy-sign">
            David Nisan Fetman, M.A., MSCP, BCBA
            <br />
            Founder &amp; Director, Navara Behavioral Group
          </p>
        </div>
      </section>

      {/* WAITLIST */}
      <section className="academy-section" id="waitlist">
        <div className="academy-wrap narrow">
          <h2>Join the founding waitlist</h2>
          <p className="academy-sub">
            Be first to hear when courses open, and lock in founding-member
            pricing.
          </p>

          {status === "done" ? (
            <div className="academy-success">
              You're on the list! 🎉 We'll be in touch as launch gets closer.
            </div>
          ) : (
            <form
              className="academy-form"
              name="academy-waitlist"
              method="POST"
              onSubmit={submit}
            >
              {!WAITLIST_ENDPOINT && (
                <p className="academy-error" role="status">
                  The waitlist is not open for signups yet, so this form cannot be submitted.
                </p>
              )}
              <p hidden>
                <label>
                  Don't fill this out:{" "}
                  <input name="bot-field" value={form["bot-field"]} onChange={update} />
                </label>
              </p>

              <label>
                Name
                <input name="name" required value={form.name} onChange={update} />
              </label>

              <label>
                Email
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={update}
                />
              </label>

              <label>
                I am a…
                <select name="role" required value={form.role} onChange={update}>
                  <option value="" disabled>
                    Select one
                  </option>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              {isAgency && (
                <label>
                  About how many RBTs and BCBAs on your team?
                  <input
                    name="agency_size"
                    inputMode="numeric"
                    value={form.agency_size}
                    onChange={update}
                  />
                </label>
              )}

              <button
                className="academy-btn primary full"
                type="submit"
                disabled={status === "sending" || !WAITLIST_ENDPOINT}
              >
                {status === "sending" ? "Adding you…" : "Join the waitlist"}
              </button>

              {status === "error" && (
                <p className="academy-error">
                  Something went wrong. Please try again, or email us directly.
                </p>
              )}
            </form>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="academy-section tinted">
        <div className="academy-wrap narrow">
          <h2>Questions</h2>
          {FAQS.map((f, i) => (
            <div className="academy-faq" key={f.q}>
              <button
                className="academy-faq-q"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                aria-expanded={openFaq === i}
              >
                {f.q}
                <span>{openFaq === i ? "–" : "+"}</span>
              </button>
              {openFaq === i && <p className="academy-faq-a">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      <footer className="academy-foot">
        <div className="academy-wrap">
          Navara Academy is a program of Navara Behavioral Group.
        </div>
      </footer>
    </main>
    <FooterSection isDarkMode={false} />
    </>
  );
}
