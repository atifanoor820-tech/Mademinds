"use client";

import { initialsOf, teamMembers } from "@/lib/siteInfo";

/* "Meet the team" — the real MadeMinds team from lib/siteInfo.js. Hidden until names are filled in. */
export default function Team() {
  const team = teamMembers();
  if (!team.length) return null;

  return (
    <section className="section mm-team" aria-labelledby="team-title">
      <div className="container">
        <div className="section__head" data-reveal>
          <h2 id="team-title">Meet the team</h2>
          <p className="lead">The people who build, launch and support every MadeMinds store.</p>
        </div>
        <ul className="mm-team__grid">
          {team.map((m, i) => (
            <li key={m.name} className="mm-team__card" data-reveal style={{ "--i": i }}>
              <span className="mm-team__photo">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.photo} alt={`${m.name}, ${m.role}`} loading="lazy" decoding="async" />
                ) : (
                  <span aria-hidden="true">{initialsOf(m.name)}</span>
                )}
              </span>
              <strong>{m.name}</strong>
              {m.role ? <span>{m.role}</span> : null}
            </li>
          ))}
        </ul>
      </div>
      <style>{`
        .mm-team__grid {
          list-style: none;
          margin: 32px 0 0;
          padding: 0;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
          gap: 24px;
        }
        .mm-team__card { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; }
        .mm-team__photo {
          width: 128px; height: 128px; border-radius: 9999px; overflow: hidden; margin-bottom: 8px;
          display: inline-flex; align-items: center; justify-content: center;
          background: #F4D9CA; color: #20201E; font-size: 32px; font-weight: 600;
        }
        .mm-team__photo img { width: 100%; height: 100%; object-fit: cover; }
        .mm-team__card strong { font-size: 16px; }
        .mm-team__card span:last-child:not(.mm-team__photo) { font-size: 14px; opacity: 0.7; }
      `}</style>
    </section>
  );
}
