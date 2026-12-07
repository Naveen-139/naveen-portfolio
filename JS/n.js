/* ==========================================================================
   NAVEEN | VIDEO EDITOR PORTFOLIO — INTERACTIONS & MOTION ENGINE
   ========================================================================== */

(() => {
    'use strict';

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    // ======================================================================
    // 1. NAVBAR SCROLL STATE, SCROLL PROGRESS & ACTIVE SECTION
    // ======================================================================

    const navbar = document.getElementById('navbar');
    const scrollProgressBar = document.getElementById('scrollProgressBar');
    const navLinkItems = document.querySelectorAll('.nav-link[data-section]');
    let scrollTicking = false;

    function updateScrollUI() {
        const scrollY = window.scrollY || window.pageYOffset;

        if (navbar) {
            navbar.classList.toggle('scrolled', scrollY > 40);
        }

        if (scrollProgressBar) {
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = docHeight > 0 ? Math.min(Math.max(scrollY / docHeight, 0), 1) : 0;
            scrollProgressBar.style.transform = `scaleX(${progress})`;
        }

        scrollTicking = false;
    }

    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            window.requestAnimationFrame(updateScrollUI);
            scrollTicking = true;
        }
    }, { passive: true });

    updateScrollUI();

    // Highlight active nav item based on visible section
    const trackedSections = document.querySelectorAll('section[id]');
    if ('IntersectionObserver' in window && trackedSections.length) {
        const sectionObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const activeId = entry.target.getAttribute('id');
                navLinkItems.forEach((link) => {
                    link.classList.toggle('active', link.dataset.section === activeId);
                });
            });
        }, {
            rootMargin: '-35% 0px -50% 0px',
            threshold: 0
        });

        trackedSections.forEach((sec) => sectionObserver.observe(sec));
    }

    // ======================================================================
    // 2. MOBILE NAVIGATION DRAWER
    // ======================================================================

    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');

    function setMenuOpen(isOpen) {
        if (!menuToggle || !navLinks) return;
        navLinks.classList.toggle('active', isOpen);
        menuToggle.classList.toggle('is-open', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
    }

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            const isOpen = !navLinks.classList.contains('active');
            setMenuOpen(isOpen);
        });

        navLinks.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', () => setMenuOpen(false));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navLinks.classList.contains('active')) {
                setMenuOpen(false);
                menuToggle.focus();
            }
        });
    }

    // ======================================================================
    // 3. VIDEO PORTFOLIO CONTROLLER (VIEWPORT AUTOPLAY + SINGLE ACTIVE VIDEO)
    // ======================================================================

    const videoCards = Array.from(document.querySelectorAll('.video-card'));
    const videoState = new Map(); // video -> { card, ratio, userPaused }
    let hoveredVideo = null;
    let activeVideo = null;

    function updatePlayingUI(targetVideo, isPlaying) {
        const meta = videoState.get(targetVideo);
        if (!meta) return;
        meta.card.classList.toggle('is-playing', isPlaying);
    }

    function pauseVideo(video) {
        if (!video.paused) {
            video.pause();
        }
        updatePlayingUI(video, false);
    }

    async function playSingleVideo(targetVideo) {
        if (!targetVideo) return;

        // Ensure only one video plays at a time
        videoState.forEach((_, video) => {
            if (video !== targetVideo) {
                pauseVideo(video);
            }
        });

        activeVideo = targetVideo;

        if (targetVideo.paused) {
            try {
                await targetVideo.play();
                updatePlayingUI(targetVideo, true);
            } catch (err) {
                // Autoplay may be blocked if unmuted or power-saving; ensure muted retry
                if (!targetVideo.muted) {
                    targetVideo.muted = true;
                    syncMuteButton(targetVideo);
                    try {
                        await targetVideo.play();
                        updatePlayingUI(targetVideo, true);
                    } catch (_) {
                        updatePlayingUI(targetVideo, false);
                    }
                }
            }
        } else {
            updatePlayingUI(targetVideo, true);
        }
    }

    function syncMuteButton(video) {
        const meta = videoState.get(video);
        if (!meta || !meta.muteBtn) return;
        const isUnmuted = !video.muted;
        meta.muteBtn.textContent = isUnmuted ? 'SOUND ON' : 'SOUND OFF';
        meta.muteBtn.classList.toggle('is-unmuted', isUnmuted);
        meta.muteBtn.setAttribute(
            'aria-label',
            `${isUnmuted ? 'Mute' : 'Unmute'} ${meta.title}`
        );
    }

    function evaluatePlayback() {
        if (document.hidden || prefersReducedMotion.matches) {
            videoState.forEach((_, video) => pauseVideo(video));
            return;
        }

        // Prioritize hovered visible video on desktop unless user explicitly paused it
        if (hoveredVideo) {
            const hoverMeta = videoState.get(hoveredVideo);
            if (hoverMeta && hoverMeta.ratio > 0.15 && !hoverMeta.userPaused) {
                playSingleVideo(hoveredVideo);
                return;
            }
        }

        // Otherwise choose the single most-visible video in the viewport
        let bestVideo = null;
        let bestRatio = 0.32; // Minimum visibility threshold before autoplaying

        videoState.forEach((meta, video) => {
            if (!meta.userPaused && meta.ratio > bestRatio) {
                bestRatio = meta.ratio;
                bestVideo = video;
            }
        });

        if (bestVideo) {
            playSingleVideo(bestVideo);
        } else {
            videoState.forEach((_, video) => pauseVideo(video));
            activeVideo = null;
        }
    }

    videoCards.forEach((card) => {
        const video = card.querySelector('.portfolio-video');
        const container = card.querySelector('.video-container');
        const muteBtn = card.querySelector('.mute-toggle');
        const titleEl = card.querySelector('h3');
        if (!video || !container) return;

        // Enforce safe mobile/autoplay defaults
        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;

        videoState.set(video, {
            card,
            container,
            muteBtn,
            title: titleEl ? titleEl.textContent.trim() : 'video',
            ratio: 0,
            userPaused: false
        });

        syncMuteButton(video);

        // Hover focus on desktop
        container.addEventListener('mouseenter', () => {
            if (!hasFinePointer.matches) return;
            hoveredVideo = video;
            const meta = videoState.get(video);
            if (meta) meta.userPaused = false;
            evaluatePlayback();
        });

        container.addEventListener('mouseleave', () => {
            if (!hasFinePointer.matches) return;
            if (hoveredVideo === video) hoveredVideo = null;
            evaluatePlayback();
        });

        // Click/tap video area to toggle play/pause
        container.addEventListener('click', (event) => {
            if (event.target.closest('.mute-toggle')) return;
            const meta = videoState.get(video);
            if (!meta) return;

            if (video.paused) {
                meta.userPaused = false;
                playSingleVideo(video);
            } else {
                meta.userPaused = true;
                pauseVideo(video);
            }
        });

        // Mute / Unmute toggle (only one unmuted video at a time)
        if (muteBtn) {
            muteBtn.addEventListener('click', (event) => {
                event.stopPropagation();
                const willUnmute = video.muted;

                // Mute all other videos when unmuting this one
                if (willUnmute) {
                    videoState.forEach((_, otherVideo) => {
                        if (otherVideo !== video && !otherVideo.muted) {
                            otherVideo.muted = true;
                            syncMuteButton(otherVideo);
                        }
                    });
                }

                video.muted = !willUnmute;
                syncMuteButton(video);

                // Ensure the unmuted video is actively playing
                if (!video.muted && video.paused) {
                    const meta = videoState.get(video);
                    if (meta) meta.userPaused = false;
                    playSingleVideo(video);
                }
            });
        }
    });

    if ('IntersectionObserver' in window && videoState.size > 0) {
        const videoObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const video = entry.target.querySelector('.portfolio-video');
                const meta = video ? videoState.get(video) : null;
                if (!meta) return;

                meta.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;

                // Reset manual pause once a card leaves the viewport completely
                if (!entry.isIntersecting) {
                    meta.userPaused = false;
                    pauseVideo(video);
                }
            });

            evaluatePlayback();
        }, {
            threshold: [0, 0.2, 0.35, 0.55, 0.75, 0.95]
        });

        videoCards.forEach((card) => videoObserver.observe(card));
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            videoState.forEach((_, video) => pauseVideo(video));
        } else {
            evaluatePlayback();
        }
    });

    // ======================================================================
    // 4. COPY EMAIL MICRO-INTERACTION
    // ======================================================================

    const copyEmailBtn = document.getElementById('copyEmailBtn');
    const copyBadge = document.getElementById('copyBadge');
    let copyTimeout = null;

    if (copyEmailBtn && copyBadge) {
        copyEmailBtn.addEventListener('click', async () => {
            const email = copyEmailBtn.dataset.email || 'nnavi7060@gmail.com';
            try {
                await navigator.clipboard.writeText(email);
            } catch (_) {
                // Fallback for non-HTTPS contexts
                const tempInput = document.createElement('input');
                tempInput.value = email;
                document.body.appendChild(tempInput);
                tempInput.select();
                document.execCommand('copy');
                document.body.removeChild(tempInput);
            }

            copyEmailBtn.classList.add('is-copied');
            copyBadge.textContent = 'COPIED';

            clearTimeout(copyTimeout);
            copyTimeout = setTimeout(() => {
                copyEmailBtn.classList.remove('is-copied');
                copyBadge.textContent = 'COPY';
            }, 2200);
        });
    }

    // ======================================================================
    // 5. MAGNETIC BUTTONS & CUSTOM CURSOR (DESKTOP ONLY)
    // ======================================================================

    function initPointerInteractions() {
        if (!hasFinePointer.matches || prefersReducedMotion.matches) return;

        // Magnetic CTA buttons
        document.querySelectorAll('[data-magnetic]').forEach((el) => {
            el.addEventListener('mousemove', (e) => {
                const rect = el.getBoundingClientRect();
                const relX = e.clientX - rect.left - rect.width / 2;
                const relY = e.clientY - rect.top - rect.height / 2;
                el.style.transform = `translate3d(${relX * 0.22}px, ${relY * 0.22}px, 0)`;
            });

            el.addEventListener('mouseleave', () => {
                el.style.transform = 'translate3d(0, 0, 0)';
            });
        });

        // Custom studio cursor
        const cursor = document.getElementById('customCursor');
        if (!cursor) return;

        const dot = cursor.querySelector('.cursor-dot');
        const ring = cursor.querySelector('.cursor-ring');
        const label = document.getElementById('cursorLabel');
        if (!dot || !ring || !label) return;

        document.body.classList.add('has-custom-cursor');

        let mouseX = -100;
        let mouseY = -100;
        let ringX = -100;
        let ringY = -100;
        let rafActive = false;

        function renderCursor() {
            ringX += (mouseX - ringX) * 0.18;
            ringY += (mouseY - ringY) * 0.18;

            dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
            ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;

            if (Math.abs(mouseX - ringX) > 0.2 || Math.abs(mouseY - ringY) > 0.2) {
                window.requestAnimationFrame(renderCursor);
            } else {
                rafActive = false;
            }
        }

        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
            cursor.classList.add('is-visible');

            if (!rafActive) {
                rafActive = true;
                window.requestAnimationFrame(renderCursor);
            }
        }, { passive: true });

        document.addEventListener('mouseleave', () => {
            cursor.classList.remove('is-visible');
        });

        // Hover states
        document.querySelectorAll('a, button').forEach((interactive) => {
            interactive.addEventListener('mouseenter', () => {
                cursor.classList.add('is-hovering');
            });
            interactive.addEventListener('mouseleave', () => {
                cursor.classList.remove('is-hovering');
            });
        });

        document.querySelectorAll('[data-cursor]').forEach((target) => {
            target.addEventListener('mouseenter', () => {
                const text = target.getAttribute('data-cursor');
                if (text) {
                    label.textContent = text;
                    cursor.classList.add('has-label');
                }
            });
            target.addEventListener('mouseleave', () => {
                cursor.classList.remove('has-label');
                label.textContent = '';
            });
        });
    }

    initPointerInteractions();

    // ======================================================================
    // 6. CINEMATIC SCROLL & ENTRANCE ANIMATIONS (GSAP + FALLBACK)
    // ======================================================================

    function initFallbackReveals() {
        document.documentElement.classList.add('js-anim');
        const items = document.querySelectorAll('.reveal-item');

        if (!('IntersectionObserver' in window)) {
            items.forEach((el) => el.classList.add('is-revealed'));
            return;
        }

        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        items.forEach((el) => revealObserver.observe(el));
    }

    function initAnimations() {
        if (prefersReducedMotion.matches) return;

        if (window.gsap && window.ScrollTrigger) {
            const gsap = window.gsap;
            const ScrollTrigger = window.ScrollTrigger;
            gsap.registerPlugin(ScrollTrigger);

            // Hero entrance timeline
            const heroTl = gsap.timeline({ defaults: { ease: 'power4.out' } });
            heroTl
                .from('.hero-title .line-inner', {
                    yPercent: 115,
                    opacity: 0,
                    duration: 1.05,
                    stagger: 0.14
                })
                .from('.hero-stagger', {
                    y: 22,
                    opacity: 0,
                    duration: 0.85,
                    stagger: 0.1
                }, '-=0.62');

            // Scroll-triggered section & card reveals
            gsap.utils.toArray('.reveal-item').forEach((el) => {
                gsap.from(el, {
                    y: 34,
                    opacity: 0,
                    duration: 0.9,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                    scrollTrigger: {
                        trigger: el,
                        start: 'top 86%',
                        once: true
                    }
                });
            });

            // Staggered skill tag reveal
            const skillsList = document.querySelector('.skills-list');
            if (skillsList) {
                gsap.from('.skill-tag', {
                    y: 18,
                    opacity: 0,
                    duration: 0.65,
                    stagger: 0.05,
                    ease: 'power2.out',
                    clearProps: 'transform,opacity',
                    scrollTrigger: {
                        trigger: skillsList,
                        start: 'top 86%',
                        once: true
                    }
                });
            }

            // Subtle parallax layers
            gsap.utils.toArray('[data-parallax]').forEach((el) => {
                const depth = parseFloat(el.dataset.parallax || '0.1');
                gsap.to(el, {
                    y: () => depth * 180,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: el.closest('section') || el,
                        start: 'top bottom',
                        end: 'bottom top',
                        scrub: true
                    }
                });
            });
        } else {
            initFallbackReveals();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAnimations);
    } else {
        initAnimations();
    }
})();
