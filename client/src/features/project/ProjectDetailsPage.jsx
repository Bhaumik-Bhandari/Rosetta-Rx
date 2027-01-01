import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './project.css';

const CAPABILITIES = [
  {
    num: '01',
    span: 'span-5',
    title: 'Capture and verify every line',
    body: 'Photograph a prescription or type medicines by hand. Rosetta Rx holds parsed output in draft until a person confirms each name, strength, timing, and note.',
    meta: 'OCR intake · Manual entry · Line-by-line review',
  },
  {
    num: '02',
    span: 'span-7',
    title: 'Catch duplicate ingredients and dose conflicts early',
    body: 'Before a prescription becomes an active schedule, rule-based safety checks flag repeated active ingredients, daily ceiling totals, allergy matches, and known drug interactions so concerns are surfaced clearly with plain-language explanations.',
    meta: 'Duplicate alerts · Allergy checks · Daily totals · Interactions',
  },
  {
    num: '03',
    span: 'span-7',
    title: 'Follow a calm daily plan across three languages',
    body: 'Confirmed medicines organize into Morning, Afternoon, Evening, and Night windows. Patients can log doses, run a medicine bag check against real strips, switch to high-contrast Simple Mode, and listen to today’s schedule read aloud in English, Hindi, or Punjabi.',
    meta: 'English, हिन्दी, ਪੰਜਾਬੀ · Simple Mode · Read aloud',
  },
  {
    num: '04',
    span: 'span-5',
    title: 'Hand off records safely when care is shared',
    body: 'Printable QR health cards travel without a battery. Temporary read-only caregiver links expire automatically after 1, 7, or 30 days, while Doctor Mode and audit logs keep clinic visits grounded in verified history.',
    meta: 'Printable QR card · Expiring links · Audit log',
  },
];

const DIFFERENCES = [
  {
    topic: 'Offline reliability',
    typical: 'Needs a live connection to view schedules or log doses.',
    rosetta: 'Stores records locally in IndexedDB and queues edits transparently until you reconnect.',
  },
  {
    topic: 'Language & accessibility',
    typical: 'Small, English-only medical text with dense screens.',
    rosetta: 'English, Hindi, and Punjabi copy paired with high-contrast Simple Mode and speech playback.',
  },
  {
    topic: 'Prescription trust',
    typical: 'Automatically activates scanned text without review.',
    rosetta: 'Requires explicit human confirmation on every prescription line before scheduling.',
  },
  {
    topic: 'Shared family care',
    typical: 'Screenshots and shared passwords passed across phones.',
    rosetta: 'Time-limited, read-only caregiver shares with instant revocation and access history.',
  },
  {
    topic: 'Privacy control',
    typical: 'All-or-nothing terms buried in account menus.',
    rosetta: 'Per-purpose consent toggles, scrubbed access logs, and full local plus server account deletion.',
  },
];

const ROLES = [
  {
    role: 'Patients',
    summary: 'Follow Today, check medicines in the bag, read schedules aloud, view QR health cards, and manage personal privacy consents from a focused four-tab workspace.',
  },
  {
    role: 'Health workers',
    summary: 'Search patient lists, capture and verify prescriptions, check safety flags, and manage expiring caregiver access links across multiple families.',
  },
  {
    role: 'Doctors & supervisors',
    summary: 'Review verified timelines, inspect shared summaries during visits, search assigned records quickly, and oversee safe prescription workflows.',
  },
];

export function ProjectDetailsPage() {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const returnToDock = () => {
    if (leaving) return;
    setLeaving(true);
    try {
      window.sessionStorage.setItem('ml_return_to_dock', '1');
    } catch {
      // ignore storage errors
    }
    window.setTimeout(() => {
      navigate('/', { state: { seamless: true, returnToDock: true } });
    }, 260);
  };

  const openLogin = () => {
    window.scrollTo(0, 0);
    navigate('/login', { state: { seamless: true } });
  };

  const openTeam = () => {
    try {
      window.sessionStorage.setItem('ml_return_to_dock', '1');
    } catch {
      // ignore storage errors
    }
    window.scrollTo(0, 0);
    navigate('/team', { state: { seamless: true } });
  };

  return (
    <div className={`proj-root${leaving ? ' is-leaving' : ''}`}>
      <div className="proj-bg" aria-hidden="true">
        <img
          src="/assets/project-moss-backdrop.jpg"
          alt=""
          referrerPolicy="no-referrer"
        />
      </div>
      <div className="proj-scrim" aria-hidden="true" />

      <header className="proj-topbar">
        <button
          type="button"
          className="proj-back-link"
          onClick={returnToDock}
          aria-label="Back to landing options"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          <span>Back</span>
        </button>

        <span className="proj-wordmark">Rosetta Rx</span>

        <button type="button" className="proj-cta-btn" onClick={openLogin}>
          Open demo
        </button>
      </header>

      <main className="proj-main">
        {/* Row 1: Editorial Bento Hero Split (7 / 5) */}
        <section className="proj-bento proj-hero-grid" aria-labelledby="proj-title">
          <article className="proj-card proj-hero-copy span-7">
            <p className="proj-kicker">Project overview · Offline-first care workspace</p>
            <h1 id="proj-title" className="proj-title">
              Clear medicine schedules from every prescription.
            </h1>
            <p className="proj-lead">
              Rosetta Rx turns hard-to-read prescriptions into verified, plain-language daily schedules—built to stay readable on low-bandwidth devices, in multiple languages, and across patients, families, and clinics.
            </p>
            <div className="proj-hero-actions">
              <button type="button" className="proj-text-link" onClick={openTeam}>
                Meet the team
              </button>
            </div>
          </article>

          <figure className="proj-card proj-media-card span-5">
            <div className="proj-media-fallback" aria-hidden="true" />
            <img
              src="/assets/project-moss-detail.jpg"
              alt="Frosted glass medicine vial beside a fresh fern frond on mossy stone in morning mist"
              referrerPolicy="no-referrer"
            />
          </figure>
        </section>

        {/* Row 2: What Rosetta Rx Does — Asymmetric BoardUI Bento */}
        <section className="proj-section" aria-labelledby="proj-what-heading">
          <div className="proj-section-head">
            <h2 id="proj-what-heading">What Rosetta Rx does</h2>
            <p>Four connected workflows built around safe human verification instead of guesswork.</p>
          </div>
          <div className="proj-bento">
            {CAPABILITIES.map((item) => (
              <article key={item.num} className={`proj-card proj-cap-card ${item.span}`}>
                <span className="proj-index tabular-nums">{item.num}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <span className="proj-meta">{item.meta}</span>
              </article>
            ))}
          </div>
        </section>

        {/* Row 3: Why It Is Different */}
        <section className="proj-section" aria-labelledby="proj-diff-heading">
          <div className="proj-section-head">
            <h2 id="proj-diff-heading">Why it is different</h2>
            <p>Designed around real household constraints—spotty internet, shared phones, and language barriers.</p>
          </div>
          <div className="proj-card proj-diff-card">
            <div className="proj-diff-row proj-diff-head" aria-hidden="true">
              <span>Area</span>
              <span>Typical medication apps</span>
              <span>Rosetta Rx</span>
            </div>
            {DIFFERENCES.map((row) => (
              <div key={row.topic} className="proj-diff-row">
                <strong className="proj-diff-topic">{row.topic}</strong>
                <span className="proj-diff-typical">{row.typical}</span>
                <span className="proj-diff-ours">{row.rosetta}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Row 4: Roles built into the workspace */}
        <section className="proj-section" aria-labelledby="proj-roles-heading">
          <div className="proj-section-head">
            <h2 id="proj-roles-heading">Built for the people around each prescription</h2>
            <p>Each role opens a focused view tailored to its daily job without extra navigation noise.</p>
          </div>
          <div className="proj-bento proj-roles-grid">
            {ROLES.map((item) => (
              <article key={item.role} className="proj-card proj-role-card span-4">
                <h3>{item.role}</h3>
                <p>{item.summary}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Row 5: Quiet honesty note */}
        <section className="proj-card proj-note-band">
          <div>
            <h2>Decision support, never a replacement for clinical care</h2>
            <p>
              This preview runs on fictional demo records to showcase offline sync, verification, safety flagging, and multilingual scheduling. Always confirm diagnoses, doses, and changes with a qualified doctor or pharmacist.
            </p>
          </div>
        </section>
      </main>

      <footer className="proj-footer">
        <span className="proj-footer-brand">Rosetta Rx</span>
        <span className="proj-footer-note">Demo data · Confirm every medicine change with a doctor or pharmacist.</span>
      </footer>
    </div>
  );
}
