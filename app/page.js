"use client";

import { useRef, useState } from "react";
import Link from "next/link";

const steps = [
  { id: "upload", label: "Upload résumé" },
  { id: "review", label: "Review skills" },
  { id: "results", label: "Your matches" },
];

function Icon({ name, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  const paths = {
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h8" /></>,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path d="m9 12 2 2 4-4" /></>,
    upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M20 16.5v2A2.5 2.5 0 0 1 17.5 21h-11A2.5 2.5 0 0 1 4 18.5v-2" /></>,
    x: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
  };

  return <svg {...common}>{paths[name]}</svg>;
}

function Stepper({ current }) {
  const activeIndex = steps.findIndex((step) => step.id === current);

  return (
    <ol className="stepper" aria-label="Résumé analysis progress">
      {steps.map((step, index) => {
        const complete = index < activeIndex;
        const active = index === activeIndex;
        return (
          <li
            className={`step ${active ? "step-active" : ""} ${complete ? "step-complete" : ""}`}
            key={step.id}
            aria-current={active ? "step" : undefined}
          >
            <span className="step-number">
              {complete ? <Icon name="check" size={15} /> : `0${index + 1}`}
            </span>
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function Home() {
  const inputRef = useRef(null);
  const [step, setStep] = useState("upload");
  const [file, setFile] = useState(null);
  const [skills, setSkills] = useState([]);
  const [skillDetails, setSkillDetails] = useState([]);
  const [matches, setMatches] = useState([]);
  const [fields, setFields] = useState([]);
  const [experience, setExperience] = useState(null);
  const [education, setEducation] = useState(null);
  const [skillDraft, setSkillDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const addSkill = (value) => {
    const skill = value.trim().replace(/\s+/g, " ");
    if (skill && !skills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setSkills((current) => [...current, skill]);
    }
    setSkillDraft("");
  };

  const removeSkill = (skillToRemove) => {
    setSkills((current) => current.filter((skill) => skill !== skillToRemove));
  };

  const chooseFile = (nextFile) => {
    if (!nextFile) return;
    setError("");
    setFile(nextFile);
  };

  const analyzeResume = async (event) => {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF or DOCX résumé to get started.");
      return;
    }

    setBusy(true);
    setError("");
    const formData = new FormData();
    formData.append("resume", file);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "We couldn't read this résumé. Please try another file.");
      }

      setSkills(result.skills);
      setSkillDetails(Array.isArray(result.skillDetails) ? result.skillDetails : []);
      setFields(Array.isArray(result.fields) ? result.fields : []);
      setExperience(result.experience);
      setEducation(result.education);
      setStep("review");
    } catch (requestError) {
      setError(requestError.message || "We couldn't read this résumé. Please try another file.");
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    setStep("upload");
    setFile(null);
    setSkills([]);
    setSkillDetails([]);
    setMatches([]);
    setFields([]);
    setExperience(null);
    setEducation(null);
    setSkillDraft("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const showMatches = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "We couldn't rank roles just now.");
      }
      setMatches(Array.isArray(result.recommendations) ? result.recommendations : []);
      setStep("results");
    } catch (requestError) {
      setError(requestError.message || "We couldn't rank roles just now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main>
      <header className="site-header">
        <Link className="brand" href="/" aria-label="InternAI home">
          <span className="brand-mark">i<span>.</span></span>
          <span>InternAI</span>
        </Link>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A little clarity for your career</div>
          <h1>Find the work<br />that <span>fits you.</span></h1>
          <p>Share your résumé. We’ll find the skills you bring and the roles where they can take you.</p>
        </div>
        <div className="hero-note">
          <span><strong>Three steps</strong><small>Upload a résumé, review the skills, then see role matches</small></span>
        </div>
      </section>

      <section className="workspace" aria-label="Résumé to role matching">
        <div className="workspace-top">
          <div>
            <p className="section-kicker">YOUR CAREER COMPASS</p>
            <h2>{step === "upload" ? "Let’s get to know you" : step === "review" ? "A few things we noticed" : "Here’s where you could shine"}</h2>
          </div>
          <Stepper current={step} />
        </div>

        {step === "upload" && (
          <div className="upload-layout">
            <form className="upload-card" onSubmit={analyzeResume}>
              <button
                type="button"
                className={`drop-zone ${dragging ? "drop-zone-active" : ""}`}
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  chooseFile(event.dataTransfer.files?.[0]);
                }}
                aria-label="Choose a résumé file or drop it here"
              >
                <span className="upload-icon"><Icon name="upload" size={22} /></span>
                <strong>{file ? file.name : "Drop your résumé right here"}</strong>
                <span className="drop-copy">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Ready to analyze` : <>or <span className="browse-link">browse files</span> on your device</>}</span>
                <span className="file-types">PDF or DOCX <span>·</span> up to 5 MB</span>
              </button>
              <input
                ref={inputRef}
                className="visually-hidden"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(event) => chooseFile(event.target.files?.[0])}
                aria-label="Upload résumé"
              />
              {error && <p className="error-message" role="alert">{error}</p>}
              <button className="button button-primary upload-submit" type="submit" disabled={busy}>
                {busy ? "Reading your résumé…" : <>Find my matches <Icon name="arrow" size={18} /></>}
              </button>
              <div className="privacy-note"><Icon name="shield" size={16} /><span>Your résumé is read for this session and isn’t saved here. If an analysis service is configured, the text is sent for this request only.</span></div>
            </form>

            <aside className="how-card">
              <div className="how-card-top">
                <span className="tiny-label">HOW IT WORKS</span>
              </div>
              <div className="how-item">
                <span className="how-number">01</span>
                <div><strong>We read the details</strong><p>Skills and experience are picked out from your résumé.</p></div>
              </div>
              <div className="how-divider" />
              <div className="how-item">
                <span className="how-number">02</span>
                <div><strong>You stay in control</strong><p>Review and edit your skills before we make suggestions.</p></div>
              </div>
              <div className="how-divider" />
              <div className="how-item">
                <span className="how-number">03</span>
                <div><strong>Explore your matches</strong><p>See roles that connect with what you already know.</p></div>
              </div>
              <div className="how-foot"><span className="live-dot" /> No account needed</div>
            </aside>
          </div>
        )}

        {step === "review" && (
          <div className="review-layout">
            <section className="review-card">
              <div className="file-summary">
                <span className="file-icon"><Icon name="file" size={19} /></span>
                <span className="file-summary-name"><strong>{file?.name}</strong><small>Résumé analyzed · only used for this session</small></span>
                <span className="status-pill"><Icon name="check" size={14} /> Ready</span>
              </div>
              <div className="review-section">
                <div className="review-heading"><div><h3>Your skills</h3><p>Remove anything that doesn’t feel right, or add what we missed.</p></div><span className="count-pill">{skills.length} found</span></div>
                <div className="skill-list">
                  {skills.map((skill) => (
                    <span className="skill-chip" key={skill} title={skillDetails.find((detail) => detail.name === skill)?.evidence || undefined}>
                      {skill}
                      <button type="button" onClick={() => removeSkill(skill)} aria-label={`Remove ${skill}`}><Icon name="x" size={13} /></button>
                    </span>
                  ))}
                  {skills.length === 0 && <p className="empty-skills">No skills detected yet. Add a few below to get role suggestions.</p>}
                </div>
                <form className="add-skill-form" onSubmit={(event) => { event.preventDefault(); addSkill(skillDraft); }}>
                  <input value={skillDraft} onChange={(event) => setSkillDraft(event.target.value)} placeholder="Add a skill, e.g. Python" aria-label="Add a skill" />
                  <button className="button button-quiet" type="submit" disabled={!skillDraft.trim()}><Icon name="plus" size={16} /> Add skill</button>
                </form>
              </div>
              <div className="profile-details">
                <div><span className="detail-label">EXPERIENCE</span><strong>{experience || "Not detected"}</strong></div>
                <div><span className="detail-label">EDUCATION</span><strong>{education || "Not detected"}</strong></div>
              </div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <div className="review-actions">
                <button className="text-button" type="button" onClick={startOver}>Start over</button>
                <button className="button button-primary" type="button" onClick={showMatches} disabled={busy}>{busy ? "Finding matches…" : <>See my matches <Icon name="arrow" size={18} /></>}</button>
              </div>
            </section>
            <aside className="review-aside">
              <p className="aside-quote">Keep only the skills you actually have.</p>
              <p className="aside-caption">Your recommendations are based on the skills you choose to keep.</p>
              <div className="aside-rule" />
              <p className="aside-caption">Matches are ranked on the server from the skills you keep. Résumé files aren’t stored.</p>
            </aside>
          </div>
        )}

        {step === "results" && (
          <div className="results-layout">
            <section className="results-main">
              <div className="results-intro">
                <span className="results-badge">ROLE MATCHES</span>
                <p>Based on <strong>{skills.length} {skills.length === 1 ? "skill" : "skills"}</strong> in your profile. The score is the model’s match for those skills, from 0 to 100.</p>
              </div>
              {matches.length > 0 ? (
                <div className="role-list">
                  {matches.map((role, index) => (
                    <article className={`role-card ${index === 0 ? "role-card-top" : ""}`} key={role.id}>
                      <div className="role-card-head">
                        <div className="role-icon"><Icon name="file" size={19} /></div>
                        <span className={`match-label ${index === 0 ? "match-label-top" : ""}`}>{role.score}% match</span>
                      </div>
                      <h3>{role.title}</h3>
                      <p className="role-description">{role.description}</p>
                      <p className="role-description">{role.explanation}</p>
                      <div className="match-bar"><span style={{ width: `${role.score}%` }} /></div>
                      <div className="matched-label">SKILLS THAT MATCH</div>
                      <div className="matched-skills">
                        {role.matchedSkills.length > 0
                          ? role.matchedSkills.map((skill) => <span className="matched-chip" key={skill}>{skill}</span>)
                          : <span className="no-match-copy">No direct skill matches yet</span>}
                      </div>
                      {role.missingSkills?.length > 0 && (
                        <>
                          <div className="matched-label">ALSO LISTED FOR THIS ROLE</div>
                          <div className="matched-skills">
                            {role.missingSkills.map((skill) => <span className="missing-chip" key={skill}>{skill}</span>)}
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="no-results">
                  <h3>Add a few skills to get started</h3>
                  <p>We need at least one skill in your profile to find relevant roles.</p>
                </div>
              )}
              <div className="results-actions">
                <button className="button button-secondary" type="button" onClick={() => setStep("review")}>Edit my skills</button>
                <button className="text-button" type="button" onClick={startOver}>Analyze another résumé</button>
              </div>
            </section>
            <aside className="results-aside">
              <span className="tiny-label">YOUR PROFILE</span>
              <h3>A good place to begin</h3>
              <p className="aside-caption">These are the skills we used to find your matches. You can edit them any time.</p>
              <div className="profile-skill-list">{skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
              {fields.length > 0 && (
                <div className="aside-detail">
                  <span>CAREER FIELDS FROM THE RÉSUMÉ</span>
                  {fields.map((field) => <strong key={field.id}>{field.title} · {field.score}%</strong>)}
                </div>
              )}
              {experience && <div className="aside-detail"><span>EXPERIENCE</span><strong>{experience}</strong></div>}
              {education && <div className="aside-detail"><span>EDUCATION</span><strong>{education}</strong></div>}
              <div className="results-privacy"><Icon name="shield" size={16} /><span>Your résumé isn’t stored by this demo.</span></div>
            </aside>
          </div>
        )}
      </section>

      <footer className="site-footer">
        <span>InternAI <span className="footer-dot">·</span> A clearer path to your next role.</span>
        <span>Simple, private, and built around your skills.</span>
      </footer>
    </main>
  );
}
