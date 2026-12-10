import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion } from 'motion/react';
import {
    MAX_EMAIL_LEN,
    MAX_MESSAGE_LEN,
    MAX_NAME_LEN,
    parseApiError,
    validateContactForm,
} from './contactUtils';
import {
    EASE_OUT_EXPO,
    HeroSection,
    MotionProvider,
    ProcessTimeline,
    ProjectCard,
    ProjectModal,
    ScrollProgressBar,
    ScrollReveal,
    SkillsSection,
    useLenisScroll,
} from './motionPrimitives';
import './styles.css';

const RESUME = 'https://drive.google.com/file/d/10LoOB7sbcMMJf5jdvgHPVgcwdJRn5Spv/view';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://portfolio-ke56.onrender.com').replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 15000;

const projects = [
    ['01', 'SaaS Dashboard', 'React · Python · MySQL', 'Analytics dashboard with auth, role-based access, charts and REST APIs.'],
    ['02', 'E-Commerce Platform', 'React · REST API', 'Modern shopping experience with products, cart, checkout and admin flow.'],
    ['03', 'Task Management App', 'Full Stack', 'Collaborative workspace for tasks, teams, priorities and progress.'],
    ['04', 'Developer Portfolio', 'React · Responsive', 'Editorial portfolio system for projects, skills and career highlights.'],
    ['05', 'API Automation', 'Python · Flask · MySQL', 'Backend services for integrations, data processing and automation.'],
    ['06', 'Business Landing Page', 'Frontend', 'Conversion-focused responsive landing page built with reusable React components.']
];
const skills = [
    ['01', 'React', 'Component-driven interfaces, hooks and reusable UI systems'],
    ['02', 'JavaScript / TypeScript', 'Modern frontend architecture and typed development'],
    ['03', 'Python', 'REST APIs, backend services and automation'],
    ['04', 'MySQL', 'Relational data modeling, queries and persistence'],
    ['05', 'HTML / CSS', 'Responsive layouts, accessibility and polished visual design'],
    ['06', 'Git / GitHub', 'Version control, collaboration and deployment workflows']
];

const facts = [
    ['BENGALURU', 'Location'],
    ['FULL STACK', 'Focus'],
    ['REACT', 'Frontend'],
    ['PYTHON', 'Backend'],
];

function Arrow() {
    return <span className="arrow" aria-hidden="true">↗</span>;
}

function PortfolioApp() {
    const [open, setOpen] = useState(false);
    const [selectedProject, setSelectedProject] = useState(null);
    const [form, setForm] = useState({ name: '', email: '', message: '' });
    const [sending, setSending] = useState(false);
    const [status, setStatus] = useState({ type: 'idle', text: '' });

    const go = useLenisScroll(Boolean(selectedProject));

    const submit = async e => {
        e.preventDefault();
        if (sending) return;

        const check = validateContactForm(form);
        if (!check.valid) {
            setStatus({ type: 'error', text: check.error });
            return;
        }

        setSending(true);
        setStatus({ type: 'pending', text: 'Sending...' });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        try {
            const r = await fetch(`${API_BASE_URL}/api/contact`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(check.payload),
                signal: controller.signal,
            });
            if (!r.ok) {
                throw new Error(await parseApiError(r));
            }
            setForm({ name: '', email: '', message: '' });
            setStatus({ type: 'success', text: 'Message sent successfully.' });
        } catch (error) {
            if (error?.name === 'AbortError') {
                setStatus({ type: 'error', text: 'Request timed out. Please try again.' });
            } else if (error instanceof TypeError) {
                setStatus({
                    type: 'error',
                    text: `Could not reach the API at ${API_BASE_URL}. Check that it is available and CORS is configured.`,
                });
            } else {
                setStatus({
                    type: 'error',
                    text: error instanceof Error ? error.message : 'Unable to send message.',
                });
            }
        } finally {
            clearTimeout(timer);
            setSending(false);
        }
    };

    return (
        <div className="site">
            <header className="nav">
                <button type="button" className="brand" onClick={() => go('home')}>
                    AP<span>.</span>
                </button>
                <button
                    type="button"
                    className="menu"
                    aria-expanded={open}
                    aria-controls="primary-nav"
                    aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
                    onClick={() => setOpen(!open)}
                >
                    {open ? 'CLOSE' : 'MENU'}
                </button>
                <nav id="primary-nav" className={open ? 'links open' : 'links'}>
                    {[
                        ['home', 'Home'],
                        ['about', 'About'],
                        ['projects', 'Projects'],
                        ['skills', 'Skills'],
                        ['contact', 'Contact'],
                    ].map(([id, t]) => (
                        <button
                            type="button"
                            key={id}
                            onClick={() => {
                                go(id);
                                setOpen(false);
                            }}
                        >
                            {t}
                        </button>
                    ))}
                </nav>
                <ScrollProgressBar />
            </header>

            <main>
                <HeroSection
                    onViewProjects={() => go('projects')}
                    resumeUrl={RESUME}
                    ArrowIcon={Arrow}
                />

                <section id="about" className="about pad">
                    <ScrollReveal>
                        <p className="eyebrow">01 — INTRODUCTION</p>
                        <h2>
                            CODE WITH
                            <br />
                            <em>INTENTION.</em>
                        </h2>
                    </ScrollReveal>
                    <ScrollReveal className="copy" delay={0.08}>
                        <p className="large">
                            I’m a software developer focused on turning ideas into reliable,
                            intuitive and maintainable digital experiences.
                        </p>
                        <p>
                            My approach combines strong frontend fundamentals with practical backend
                            development. I enjoy building products end-to-end — from responsive
                            interfaces and APIs to databases and deployment-ready architecture.
                        </p>
                        <div className="facts">
                            {facts.map(([title, label], i) => (
                                <motion.b
                                    key={title}
                                    initial={{ opacity: 0, y: 18 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, amount: 0.25 }}
                                    transition={{
                                        duration: 0.5,
                                        delay: i * 0.07,
                                        ease: EASE_OUT_EXPO,
                                    }}
                                >
                                    {title}
                                    <small>{label}</small>
                                </motion.b>
                            ))}
                        </div>
                    </ScrollReveal>
                </section>

                <section id="projects" className="projects pad">
                    <ScrollReveal className="heading-row">
                        <div>
                            <p className="eyebrow">02 — SELECTED WORK</p>
                            <h2>
                                RECENT
                                <br />
                                <em>PROJECTS.</em>
                            </h2>
                        </div>
                        <p>
                            Project previews are in progress. Live demos and case studies will be
                            added as each one is ready.
                        </p>
                    </ScrollReveal>
                    <div className="grid">
                        {projects.map((p, i) => (
                            <ProjectCard
                                key={p[0]}
                                project={p}
                                index={i}
                                onSelect={(project, index) => setSelectedProject({ project, index })}
                            />
                        ))}
                    </div>
                </section>

                <SkillsSection skills={skills} ArrowIcon={Arrow} />

                <ProcessTimeline />

                <section id="contact" className="contact pad">
                    <ScrollReveal>
                        <p className="eyebrow">05 — LET’S CONNECT</p>
                        <h2>
                            HAVE A PROJECT
                            <br />
                            IN <em>MIND?</em>
                        </h2>
                        <p className="lead dark">
                            Tell me what you’re building. I’ll help turn the idea into a practical
                            digital product.
                        </p>
                        <div className="details">
                            <a href="mailto:ashishp.69000@gmail.com">ashishp.69000@gmail.com</a>
                            <span>Bengaluru, India</span>
                        </div>
                    </ScrollReveal>
                    <ScrollReveal as="form" delay={0.08} onSubmit={submit} noValidate>
                        <label>
                            YOUR NAME
                            <input
                                required
                                name="name"
                                autoComplete="name"
                                maxLength={MAX_NAME_LEN}
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                placeholder="Your name"
                            />
                        </label>
                        <label>
                            EMAIL
                            <input
                                required
                                name="email"
                                type="email"
                                autoComplete="email"
                                maxLength={MAX_EMAIL_LEN}
                                value={form.email}
                                onChange={e => setForm({ ...form, email: e.target.value })}
                                placeholder="you@example.com"
                            />
                        </label>
                        <label>
                            MESSAGE
                            <textarea
                                required
                                name="message"
                                rows="5"
                                maxLength={MAX_MESSAGE_LEN}
                                value={form.message}
                                onChange={e => setForm({ ...form, message: e.target.value })}
                                placeholder="Tell me about your project..."
                            />
                        </label>
                        <motion.button
                            className="primary"
                            type="submit"
                            disabled={sending}
                            whileHover={sending ? undefined : { y: -2 }}
                            whileTap={sending ? undefined : { scale: 0.985 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                        >
                            {sending ? 'SENDING...' : 'SEND MESSAGE'} <Arrow />
                        </motion.button>
                        {status.text && (
                            <p
                                className={`status ${status.type === 'error' ? 'error' : ''}`}
                                role="status"
                                aria-live="polite"
                            >
                                {status.text}
                            </p>
                        )}
                    </ScrollReveal>
                </section>
            </main>

            <footer>
                <div>
                    <strong>
                        ASHISH PRADHAN<span>.</span>
                    </strong>
                    <small>SOFTWARE DEVELOPER</small>
                </div>
                <p>© {new Date().getFullYear()} Ashish Pradhan. Built with React.</p>
                <a href={RESUME} target="_blank" rel="noreferrer">
                    RESUME ↗
                </a>
            </footer>

            <ProjectModal
                selected={selectedProject}
                onClose={() => setSelectedProject(null)}
                onContact={() => go('contact')}
            />
        </div>
    );
}

function App() {
    return (
        <MotionProvider>
            <PortfolioApp />
        </MotionProvider>
    );
}

createRoot(document.getElementById('root')).render(<App />);
