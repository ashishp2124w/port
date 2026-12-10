import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import {
    AnimatePresence,
    MotionConfig,
    cancelFrame,
    frame,
    motion,
    useMotionTemplate,
    useMotionValue,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
} from 'motion/react';

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

export function useIsFinePointer() {
    const [isFine, setIsFine] = useState(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return false;
        }
        return window.matchMedia('(pointer: fine) and (hover: hover)').matches;
    });

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return undefined;
        }
        const mq = window.matchMedia('(pointer: fine) and (hover: hover)');
        const update = () => setIsFine(mq.matches);
        update();
        mq.addEventListener('change', update);
        return () => mq.removeEventListener('change', update);
    }, []);

    return isFine;
}

export function useLenisScroll(paused = false) {
    const prefersReducedMotion = useReducedMotion();
    const lenisRef = useRef(null);

    useEffect(() => {
        if (typeof window === 'undefined' || prefersReducedMotion) {
            lenisRef.current = null;
            return undefined;
        }

        const lenis = new Lenis({
            duration: 1.15,
            easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            smoothWheel: true,
            touchMultiplier: 1.4,
            autoRaf: false,
        });

        lenisRef.current = lenis;
        document.documentElement.classList.add('lenis-active');

        const onFrame = data => {
            lenis.raf(data.timestamp);
        };
        frame.update(onFrame, true);

        const onAnchorClick = event => {
            const anchor = event.target?.closest?.('a[href^="#"]');
            if (!anchor) return;
            const hash = anchor.getAttribute('href');
            if (!hash || hash === '#') return;
            const target = document.getElementById(hash.slice(1));
            if (!target) return;
            event.preventDefault();
            lenis.scrollTo(target, { offset: -76, duration: 1.1 });
        };
        document.addEventListener('click', onAnchorClick);

        return () => {
            document.removeEventListener('click', onAnchorClick);
            cancelFrame(onFrame);
            document.documentElement.classList.remove('lenis-active');
            lenis.destroy();
            if (lenisRef.current === lenis) {
                lenisRef.current = null;
            }
        };
    }, [prefersReducedMotion]);

    useEffect(() => {
        const lenis = lenisRef.current;
        if (!lenis) return;
        if (paused) {
            lenis.stop();
        } else {
            lenis.start();
        }
    }, [paused]);

    const scrollToId = useCallback(
        id => {
            const target = document.getElementById(id);
            if (!target) return;
            if (lenisRef.current && !prefersReducedMotion) {
                lenisRef.current.scrollTo(target, {
                    offset: id === 'home' ? 0 : -76,
                    duration: 1.1,
                });
                return;
            }
            target.scrollIntoView({
                behavior: prefersReducedMotion ? 'auto' : 'smooth',
                block: 'start',
            });
        },
        [prefersReducedMotion]
    );

    return scrollToId;
}

export function MotionProvider({ children }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function ScrollProgressBar() {
    const { scrollYProgress } = useScroll();
    const scaleX = useSpring(scrollYProgress, {
        stiffness: 220,
        damping: 32,
        restDelta: 0.001,
    });

    return <motion.div className="nav-progress" style={{ scaleX }} aria-hidden="true" />;
}

export function ScrollReveal({
    children,
    className = '',
    delay = 0,
    y = 26,
    as = 'div',
    ...rest
}) {
    const prefersReducedMotion = useReducedMotion();
    const Component = motion[as] || motion.div;

    if (prefersReducedMotion) {
        const PlainTag = as;
        return (
            <PlainTag className={className} {...rest}>
                {children}
            </PlainTag>
        );
    }

    return (
        <Component
            className={className}
            initial={{ opacity: 0, y }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.65, delay, ease: EASE_OUT_EXPO }}
            {...rest}
        >
            {children}
        </Component>
    );
}

const HERO_CONTAINER = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.085,
            delayChildren: 0.06,
        },
    },
};

const HERO_LINE_CONTAINER = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.07,
        },
    },
};

export function HeroSection({ onViewProjects, resumeUrl, ArrowIcon }) {
    const prefersReducedMotion = useReducedMotion();
    const isFinePointer = useIsFinePointer();
    const heroRef = useRef(null);

    const pointerX = useMotionValue(-999);
    const pointerY = useMotionValue(-999);
    const glowX = useSpring(pointerX, { stiffness: 180, damping: 28, mass: 0.6 });
    const glowY = useSpring(pointerY, { stiffness: 180, damping: 28, mass: 0.6 });
    const glowOpacity = useMotionValue(0);
    const smoothOpacity = useSpring(glowOpacity, { stiffness: 200, damping: 30 });

    const spotlightBg = useMotionTemplate`radial-gradient(520px circle at ${glowX}px ${glowY}px, rgba(155, 231, 209, 0.14), rgba(56, 159, 170, 0.06) 42%, transparent 72%)`;

    const cardTiltX = useMotionValue(0);
    const cardTiltY = useMotionValue(0);
    const smoothCardTiltX = useSpring(cardTiltX, { stiffness: 200, damping: 24 });
    const smoothCardTiltY = useSpring(cardTiltY, { stiffness: 200, damping: 24 });

    const handlePointerMove = useCallback(
        event => {
            if (!isFinePointer || prefersReducedMotion || !heroRef.current) return;
            const rect = heroRef.current.getBoundingClientRect();
            const relX = event.clientX - rect.left;
            const relY = event.clientY - rect.top;
            pointerX.set(relX);
            pointerY.set(relY);
            glowOpacity.set(1);

            const normX = relX / rect.width - 0.5;
            const normY = relY / rect.height - 0.5;
            cardTiltY.set(normX * 7);
            cardTiltX.set(-normY * 7);
        },
        [isFinePointer, prefersReducedMotion, pointerX, pointerY, glowOpacity, cardTiltX, cardTiltY]
    );

    const handlePointerLeave = useCallback(() => {
        glowOpacity.set(0);
        cardTiltX.set(0);
        cardTiltY.set(0);
    }, [glowOpacity, cardTiltX, cardTiltY]);

    const itemVariants = {
        hidden: prefersReducedMotion
            ? { opacity: 1, y: 0, filter: 'blur(0px)' }
            : { opacity: 0, y: 24, filter: 'blur(8px)' },
        visible: {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            transition: {
                duration: prefersReducedMotion ? 0 : 0.65,
                ease: EASE_OUT_EXPO,
            },
        },
    };

    const wordVariants = {
        hidden: prefersReducedMotion
            ? { opacity: 1, y: 0, filter: 'blur(0px)' }
            : { opacity: 0, y: 28, filter: 'blur(10px)' },
        visible: {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            transition: {
                duration: prefersReducedMotion ? 0 : 0.62,
                ease: EASE_OUT_EXPO,
            },
        },
    };

    return (
        <section
            id="home"
            ref={heroRef}
            className="hero pad"
            onPointerMove={isFinePointer && !prefersReducedMotion ? handlePointerMove : undefined}
            onPointerLeave={isFinePointer && !prefersReducedMotion ? handlePointerLeave : undefined}
        >
            <div className="hero-ambient" aria-hidden="true" />
            <div className="hero-grid-bg" aria-hidden="true" />
            {isFinePointer && !prefersReducedMotion && (
                <motion.div
                    className="hero-cursor-glow"
                    aria-hidden="true"
                    style={{
                        background: spotlightBg,
                        opacity: smoothOpacity,
                    }}
                />
            )}

            <motion.div
                className="hero-copy"
                variants={HERO_CONTAINER}
                initial={prefersReducedMotion ? false : 'hidden'}
                animate="visible"
            >
                <motion.p className="eyebrow" variants={itemVariants}>
                    SOFTWARE DEVELOPER · BENGALURU
                </motion.p>

                <motion.h1 variants={HERO_LINE_CONTAINER}>
                    <motion.span className="hero-line" variants={wordVariants}>
                        BUILDING
                    </motion.span>
                    <motion.span className="hero-line hero-accent" variants={wordVariants}>
                        USEFUL
                    </motion.span>
                    <motion.span className="hero-line" variants={wordVariants}>
                        DIGITAL
                    </motion.span>
                    <motion.span className="hero-line" variants={wordVariants}>
                        PRODUCTS<span className="dot">.</span>
                    </motion.span>
                </motion.h1>

                <motion.p className="lead" variants={itemVariants}>
                    Hi, I’m Ashish Pradhan. I build clean, scalable and user-focused web applications
                    using React, Python and MySQL.
                </motion.p>

                <motion.div className="actions" variants={itemVariants}>
                    <motion.button
                        type="button"
                        className="primary"
                        onClick={onViewProjects}
                        whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.015 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    >
                        VIEW PROJECTS <ArrowIcon />
                    </motion.button>
                    <motion.a
                        className="secondary"
                        href={resumeUrl}
                        target="_blank"
                        rel="noreferrer"
                        whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.015 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    >
                        DOWNLOAD RESUME ↓
                    </motion.a>
                </motion.div>
            </motion.div>

            <motion.div
                className="hero-art"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.8, delay: 0.18, ease: EASE_OUT_EXPO }}
            >
                <motion.div
                    className="art-card-tilt"
                    style={
                        isFinePointer && !prefersReducedMotion
                            ? {
                                  rotateX: smoothCardTiltX,
                                  rotateY: smoothCardTiltY,
                                  transformPerspective: 950,
                              }
                            : undefined
                    }
                >
                    <div className="art-card">
                        <div className="code">
                            <b>01</b>
                            <span>react()</span>
                            <span>python()</span>
                            <span>mysql()</span>
                            <span>ship()</span>
                        </div>
                        <div className="monogram" aria-hidden="true">
                            AP
                        </div>
                    </div>
                </motion.div>
                <motion.span
                    className="hero-badge"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.55, delay: 0.36, ease: EASE_OUT_EXPO }}
                >
                    REACT / PYTHON
                </motion.span>
                <motion.span
                    className="hero-badge"
                    initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.55, delay: 0.44, ease: EASE_OUT_EXPO }}
                >
                    DESIGN × CODE
                </motion.span>
            </motion.div>
        </section>
    );
}

function ProjectVisual({ index }) {
    if (index === 0) {
        return (
            <div className="dashboard-window">
                <div className="dashboard-sidebar">
                    <b>
                        A<span>.</span>
                    </b>
                    <i className="active" />
                    <i />
                    <i />
                    <i />
                </div>
                <div className="dashboard-main">
                    <div className="dashboard-head">
                        <b>Overview</b>
                        <span>•••</span>
                    </div>
                    <div className="dashboard-stats">
                        <div>
                            <small>REVENUE</small>
                            <b>$24,860</b>
                            <span>+12.8%</span>
                        </div>
                        <div>
                            <small>ORDERS</small>
                            <b>1,284</b>
                            <span>+8.2%</span>
                        </div>
                    </div>
                    <div className="dashboard-chart">
                        <div>
                            <b>Revenue growth</b>
                            <small>LAST 7 DAYS</small>
                        </div>
                        <div className="dashboard-bars">
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
                        </div>
                    </div>
                    <div className="dashboard-progress">
                        <span>Dashboard UI</span>
                        <b>68%</b>
                        <i>
                            <span />
                        </i>
                    </div>
                </div>
                <span className="dashboard-stamp">
                    BUILDING
                    <br />
                    IN PUBLIC
                </span>
            </div>
        );
    }
    return (
        <div className="browser">
            <i />
            <i />
            <i />
            <div>
                <span />
                <span />
                <span />
            </div>
        </div>
    );
}

export function ProjectCard({ project, index, onSelect }) {
    const prefersReducedMotion = useReducedMotion();
    const isFinePointer = useIsFinePointer();
    const cardRef = useRef(null);

    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);
    const rotateX = useMotionValue(0);
    const rotateY = useMotionValue(0);
    const spotOpacity = useMotionValue(0);

    const smoothRotateX = useSpring(rotateX, { stiffness: 260, damping: 24 });
    const smoothRotateY = useSpring(rotateY, { stiffness: 260, damping: 24 });
    const smoothSpotX = useSpring(mouseX, { stiffness: 280, damping: 28 });
    const smoothSpotY = useSpring(mouseY, { stiffness: 280, damping: 28 });
    const smoothSpotOpacity = useSpring(spotOpacity, { stiffness: 260, damping: 28 });

    const spotlight = useMotionTemplate`radial-gradient(360px circle at ${smoothSpotX}px ${smoothSpotY}px, rgba(155, 231, 209, 0.16), rgba(155, 231, 209, 0.04) 45%, transparent 72%)`;

    const handlePointerMove = useCallback(
        event => {
            if (!isFinePointer || prefersReducedMotion || !cardRef.current) return;
            const rect = cardRef.current.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            mouseX.set(x);
            mouseY.set(y);
            spotOpacity.set(1);

            const px = x / rect.width - 0.5;
            const py = y / rect.height - 0.5;
            rotateX.set(-py * 8);
            rotateY.set(px * 8);
        },
        [isFinePointer, prefersReducedMotion, mouseX, mouseY, spotOpacity, rotateX, rotateY]
    );

    const handlePointerLeave = useCallback(() => {
        spotOpacity.set(0);
        rotateX.set(0);
        rotateY.set(0);
    }, [spotOpacity, rotateX, rotateY]);

    const handleSelect = () => {
        spotOpacity.set(0);
        rotateX.set(0);
        rotateY.set(0);
        onSelect(project, index);
    };

    const handleKeyDown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleSelect();
        }
    };

    const canTilt = isFinePointer && !prefersReducedMotion;

    return (
        <div className={`project-slot slot-${index}`}>
            <motion.article
                ref={cardRef}
                layoutId={prefersReducedMotion ? undefined : `project-card-${project[0]}`}
                className={`project p${index} work-in-progress`}
                role="button"
                tabIndex={0}
                aria-label={`${project[1]} — preview project details`}
                onClick={handleSelect}
                onKeyDown={handleKeyDown}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{
                    duration: 0.62,
                    delay: (index % 3) * 0.09,
                    ease: EASE_OUT_EXPO,
                }}
                whileHover={prefersReducedMotion ? undefined : { y: -8 }}
                onPointerMove={canTilt ? handlePointerMove : undefined}
                onPointerLeave={canTilt ? handlePointerLeave : undefined}
                style={
                    canTilt
                        ? {
                              rotateX: smoothRotateX,
                              rotateY: smoothRotateY,
                              transformPerspective: 920,
                          }
                        : undefined
                }
            >
                {canTilt && (
                    <motion.div
                        className="project-spotlight"
                        aria-hidden="true"
                        style={{
                            background: spotlight,
                            opacity: smoothSpotOpacity,
                        }}
                    />
                )}
                <div className="top">
                    <span>{project[0]}</span>
                    <span className="wip-status">
                        <i /> IN PROGRESS
                    </span>
                </div>
                <div className={`visual${index === 0 ? ' dashboard-visual' : ''}`}>
                    <ProjectVisual index={index} />
                </div>
                <small>{project[2]}</small>
                <h3>{project[1]}</h3>
                <p>{project[3]}</p>
                <div className="tags">
                    <span>React</span>
                    <span>Python</span>
                    <span>MySQL</span>
                </div>
                <div className="project-link wip-link">
                    CASE STUDY COMING SOON <span aria-hidden="true">↗</span>
                </div>
            </motion.article>
        </div>
    );
}

export function ProjectModal({ selected, onClose, onContact }) {
    const prefersReducedMotion = useReducedMotion();

    useEffect(() => {
        if (!selected) return undefined;
        const onKeyDown = event => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selected, onClose]);

    const project = selected?.project;
    const index = selected?.index ?? 0;

    return (
        <AnimatePresence>
            {project && (
                <motion.div
                    className="project-modal-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
                    onClick={onClose}
                    role="presentation"
                >
                    <motion.div
                        layoutId={prefersReducedMotion ? undefined : `project-card-${project[0]}`}
                        className={`project-modal p${index}`}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="project-modal-title"
                        onClick={event => event.stopPropagation()}
                        transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                    >
                        <div className="project-modal-top">
                            <span>{project[0]} · PREVIEW</span>
                            <div className="project-modal-actions">
                                <span className="wip-status">
                                    <i /> IN PROGRESS
                                </span>
                                <button
                                    type="button"
                                    className="project-modal-close"
                                    onClick={onClose}
                                    aria-label="Close project preview"
                                >
                                    CLOSE ✕
                                </button>
                            </div>
                        </div>

                        <div className={`visual project-modal-visual${index === 0 ? ' dashboard-visual' : ''}`}>
                            <ProjectVisual index={index} />
                        </div>

                        <small className="project-modal-stack">{project[2]}</small>
                        <h3 id="project-modal-title">{project[1]}</h3>
                        <p className="project-modal-desc">{project[3]}</p>

                        <div className="tags">
                            <span>React</span>
                            <span>Python</span>
                            <span>MySQL</span>
                        </div>

                        <div className="project-modal-footer">
                            <span className="wip-note">
                                Live demo &amp; detailed case study are currently being prepared.
                            </span>
                            <button
                                type="button"
                                className="primary"
                                onClick={() => {
                                    onClose();
                                    onContact();
                                }}
                            >
                                DISCUSS THIS PROJECT <span className="arrow" aria-hidden="true">↗</span>
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

function TechIcon({ name }) {
    switch (name) {
        case 'React':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
                    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" />
                    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)" />
                    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)" />
                </svg>
            );
        case 'JavaScript / TypeScript':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <path d="M8 14.5c.6 1 1.4 1.5 2.4 1.5 1.1 0 1.8-.6 1.8-1.6V9" />
                    <path d="M15 9.5h3M16.5 9.5V16" />
                </svg>
            );
        case 'Python':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M12 3c-3 0-4.5 1.1-4.5 3.2V8h5v1.5H6.2C4.3 9.5 3 10.8 3 13s1.3 3.5 3.2 3.5H8v-2c0-1.7 1.3-3 3-3h4c1.4 0 2.5-1.1 2.5-2.5V6.2C17.5 4.1 15.2 3 12 3Z" />
                    <path d="M12 21c3 0 4.5-1.1 4.5-3.2V16h-5v-1.5h6.3c1.9 0 3.2-1.3 3.2-3.5S19.7 7.5 17.8 7.5H16v2c0 1.7-1.3 3-3 3H9c-1.4 0-2.5 1.1-2.5 2.5v2.8C6.5 19.9 8.8 21 12 21Z" />
                </svg>
            );
        case 'MySQL':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <ellipse cx="12" cy="6" rx="7.5" ry="2.8" />
                    <path d="M4.5 6v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" />
                    <path d="M4.5 12v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6" />
                </svg>
            );
        case 'HTML / CSS':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M8 7L3 12l5 5" />
                    <path d="M16 7l5 5-5 5" />
                    <path d="M13.5 5l-3 14" />
                </svg>
            );
        case 'Git / GitHub':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <circle cx="6" cy="6" r="2.2" />
                    <circle cx="6" cy="18" r="2.2" />
                    <circle cx="18" cy="9" r="2.2" />
                    <path d="M6 8.2v7.6M8.2 18c4.5 0 9.8-1.5 9.8-6.8" />
                </svg>
            );
        case 'Flask':
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M9 3h6M10 3v5.5L5.2 17.6A2.2 2.2 0 0 0 7.2 21h9.6a2.2 2.2 0 0 0 2-3.4L14 8.5V3" />
                    <path d="M7.5 15h9" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <rect x="4" y="5" width="16" height="14" rx="2" />
                    <path d="M8 10h8M8 14h5" />
                </svg>
            );
    }
}

const MARQUEE_ROW_ONE = [
    { id: 'react', name: 'React', tag: 'Frontend UI' },
    { id: 'js-ts', name: 'JavaScript / TypeScript', tag: 'Typed Architecture' },
    { id: 'html-css', name: 'HTML / CSS', tag: 'Responsive Systems' },
    { id: 'python', name: 'Python', tag: 'Backend Services' },
];

const MARQUEE_ROW_TWO = [
    { id: 'mysql', name: 'MySQL', tag: 'Relational Data' },
    { id: 'flask', name: 'Flask', tag: 'REST APIs' },
    { id: 'git', name: 'Git / GitHub', tag: 'Version Control' },
    { id: 'rest', name: 'REST APIs', tag: 'Integrations' },
];

function MarqueeRow({ items, direction = 'left' }) {
    const prefersReducedMotion = useReducedMotion();
    const half = [...items, ...items];
    const duplicated = [...half, ...half];

    return (
        <div className="marquee-viewport" aria-label={`Technology stack row scrolling ${direction}`}>
            <div className={`marquee-track marquee-${direction}`}>
                {duplicated.map((item, idx) => (
                    <motion.div
                        key={`${item.id}-${idx}`}
                        className="tech-badge"
                        aria-hidden={idx >= items.length}
                        data-marquee-dup={idx >= items.length ? 'true' : undefined}
                        whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.04 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                    >
                        <span className="tech-badge-icon">
                            <TechIcon name={item.name} />
                        </span>
                        <span className="tech-badge-name">{item.name}</span>
                        <span className="tech-badge-tag">{item.tag}</span>
                    </motion.div>
                ))}
            </div>
        </div>
    );
}

export function SkillsSection({ skills, ArrowIcon }) {
    const prefersReducedMotion = useReducedMotion();

    return (
        <section id="skills" className="skills pad">
            <ScrollReveal>
                <p className="eyebrow">03 — CONTENT</p>
                <h2>
                    TOOLS FOR
                    <br />
                    <em>BUILDING.</em>
                </h2>
            </ScrollReveal>

            <div className="skills-content">
                <div className="skill-list">
                    {skills.map((s, idx) => (
                        <motion.div
                            className="skill"
                            key={s[0]}
                            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.2 }}
                            transition={{
                                duration: 0.52,
                                delay: idx * 0.055,
                                ease: EASE_OUT_EXPO,
                            }}
                        >
                            <span>{s[0]}</span>
                            <div className="skill-heading">
                                <span className="skill-icon" aria-hidden="true">
                                    <TechIcon name={s[1]} />
                                </span>
                                <h3>{s[1]}</h3>
                            </div>
                            <p>{s[2]}</p>
                            <ArrowIcon />
                        </motion.div>
                    ))}
                </div>

                <div className="skills-marquee-wrap">
                    <MarqueeRow items={MARQUEE_ROW_ONE} direction="left" />
                    <MarqueeRow items={MARQUEE_ROW_TWO} direction="right" />
                </div>
            </div>
        </section>
    );
}

const PROCESS_STEPS = [
    ['01', 'Discover', 'Understand the problem, users and goal.'],
    ['02', 'Structure', 'Plan components, APIs, database and flows.'],
    ['03', 'Develop', 'Build responsive UI and reliable services.'],
    ['04', 'Refine', 'Test, optimize and polish the experience.'],
];

export function ProcessTimeline() {
    const prefersReducedMotion = useReducedMotion();
    const timelineRef = useRef(null);

    const { scrollYProgress } = useScroll({
        target: timelineRef,
        offset: ['start 82%', 'end 68%'],
    });

    const smoothProgress = useSpring(scrollYProgress, {
        stiffness: 150,
        damping: 26,
        restDelta: 0.001,
    });

    const lineScaleY = useTransform(smoothProgress, [0, 1], [0, 1]);
    const lineScaleX = useTransform(smoothProgress, [0, 1], [0, 1]);

    return (
        <section className="process pad" ref={timelineRef}>
            <ScrollReveal className="panel">
                <div className="panel-grid-bg" aria-hidden="true" />
                <p className="eyebrow">04 — DEVELOPMENT PROCESS</p>
                <h2>
                    IDEA → DESIGN
                    <br />
                    → BUILD → <em>SHIP.</em>
                </h2>

                <div className="timeline-shell">
                    <div className="timeline-track-vertical" aria-hidden="true">
                        <motion.span
                            className="timeline-fill-vertical"
                            style={prefersReducedMotion ? { scaleY: 1 } : { scaleY: lineScaleY }}
                        />
                    </div>
                    <div className="timeline-track-horizontal" aria-hidden="true">
                        <motion.span
                            className="timeline-fill-horizontal"
                            style={prefersReducedMotion ? { scaleX: 1 } : { scaleX: lineScaleX }}
                        />
                    </div>

                    <div className="process-grid">
                        {PROCESS_STEPS.map((step, idx) => (
                            <motion.div
                                key={step[0]}
                                className="process-step"
                                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{
                                    duration: 0.55,
                                    delay: idx * 0.09,
                                    ease: EASE_OUT_EXPO,
                                }}
                            >
                                <span className="process-node" aria-hidden="true" />
                                <motion.b
                                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, amount: 0.2 }}
                                    transition={{
                                        duration: 0.4,
                                        delay: idx * 0.09 + 0.06,
                                        ease: EASE_OUT_EXPO,
                                    }}
                                >
                                    {step[0]}
                                </motion.b>
                                <motion.h3
                                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, amount: 0.2 }}
                                    transition={{
                                        duration: 0.45,
                                        delay: idx * 0.09 + 0.12,
                                        ease: EASE_OUT_EXPO,
                                    }}
                                >
                                    {step[1]}
                                </motion.h3>
                                <motion.p
                                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, amount: 0.2 }}
                                    transition={{
                                        duration: 0.45,
                                        delay: idx * 0.09 + 0.18,
                                        ease: EASE_OUT_EXPO,
                                    }}
                                >
                                    {step[2]}
                                </motion.p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </ScrollReveal>
        </section>
    );
}
