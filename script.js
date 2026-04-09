// ─── Orbit Animation Engine ───────────────────────────────
(function () {
  const scene = document.getElementById('orbitScene');
  if (!scene) return;

  const canvas = document.getElementById('orbit-canvas');
  const ctx = canvas.getContext('2d');

  const NODES = [
    // ring 1 — inner
    { label: 'Kafka',    ring: 1, offset: 0 },
    { label: 'BigQuery', ring: 1, offset: 120 },
    { label: 'PySpark',  ring: 1, offset: 240 },
    // ring 2 — outer
    { label: 'AWS',      ring: 2, offset: 30 },
    { label: 'GCP',      ring: 2, offset: 150 },
    { label: 'Airflow',  ring: 2, offset: 270 },
  ];

  // Speeds (degrees/second)
  const SPEED_1 = 20;   // inner ring
  const SPEED_2 = -13;  // outer ring, opposite direction

  let R1 = 100;
  let R2 = 160;
  let W, H, cx, cy;

  // Build node elements
  const nodeEls = NODES.map((n) => {
    const el = document.createElement('div');
    el.className = `orbit-node ring-${n.ring}`;
    el.innerHTML = `<span class="node-dot"></span>${n.label}`;
    scene.appendChild(el);
    return el;
  });

  function resize() {
    W = scene.offsetWidth;
    H = scene.offsetHeight;
    cx = W / 2;
    cy = H / 2;
    canvas.width  = W;
    canvas.height = H;

    // Scale radii to scene size
    const base = Math.min(W, H);
    R1 = base * 0.278;
    R2 = base * 0.444;
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });

  // Angle state (degrees)
  let angle1 = 0;
  let angle2 = 0;
  let last = null;

  // Mouse influence
  let mouseX = 0, mouseY = 0;
  scene.addEventListener('mousemove', (e) => {
    const rect = scene.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / W - 0.5) * 2;  // -1 to 1
    mouseY = ((e.clientY - rect.top)  / H - 0.5) * 2;
  });
  scene.addEventListener('mouseleave', () => { mouseX = 0; mouseY = 0; });

  // Lerp state for smooth mouse tilt
  let tiltX = 0, tiltY = 0;

  function tick(ts) {
    if (!last) last = ts;
    const dt = Math.min((ts - last) / 1000, 0.05); // seconds, capped
    last = ts;

    angle1 += SPEED_1 * dt;
    angle2 += SPEED_2 * dt;

    // Smooth tilt toward mouse
    const targetTiltY =  mouseX * 14;  // degrees
    const targetTiltX = -mouseY * 10;
    tiltX += (targetTiltX - tiltX) * 0.06;
    tiltY += (targetTiltY - tiltY) * 0.06;

    const baseTransform = `rotateX(${18 + tiltX}deg) rotateY(${tiltY}deg) rotateZ(-6deg)`;

    // Position nodes
    const positions = []; // [{x, y}]

    NODES.forEach((n, i) => {
      const speed  = n.ring === 1 ? angle1 : angle2;
      const radius = n.ring === 1 ? R1 : R2;
      const angleDeg = speed + n.offset;
      const angleRad = (angleDeg * Math.PI) / 180;

      const x = cx + Math.cos(angleRad) * radius;
      const y = cy + Math.sin(angleRad) * radius;

      nodeEls[i].style.left = x + 'px';
      nodeEls[i].style.top  = y + 'px';

      positions.push({ x, y });
    });

    // Draw canvas: connector lines from center to nodes
    ctx.clearRect(0, 0, W, H);

    positions.forEach(({ x, y }, i) => {
      const n = NODES[i];
      const isInner = n.ring === 1;
      const gradient = ctx.createLinearGradient(cx, cy, x, y);
      gradient.addColorStop(0, isInner ? 'rgba(108,99,255,0.4)' : 'rgba(34,197,94,0.3)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dot at node end
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fillStyle = isInner ? 'rgba(108,99,255,0.7)' : 'rgba(34,197,94,0.7)';
      ctx.fill();
    });

    // Apply 3D tilt to the whole scene's child layout
    // We tilt via a wrapper div "orbit-stage" instead of the scene itself
    // so canvas coords still match. Apply tilt CSS to the rings + nodes container.
    // Since we're doing 2D canvas + CSS overlay, just apply a mild CSS perspective tilt.
    const rings = scene.querySelectorAll('.orbit-ring, .orbit-ping, .orbit-center');
    rings.forEach(el => {
      el.style.transform = el.classList.contains('orbit-center')
        ? `translate(-50%, -50%)`
        : '';
    });

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();

// ─── Scroll Reveal (IntersectionObserver) ────────────────
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('in-view'), 40);
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1, rootMargin: '-40px' }
);

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

// ─── Group stagger for grids ──────────────────────────────
const groupObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const siblings = entry.target.parentElement.querySelectorAll('.reveal');
        siblings.forEach((el, i) => setTimeout(() => el.classList.add('in-view'), i * 60));
        groupObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.05, rootMargin: '-20px' }
);

document.querySelectorAll('.skills-grid, .awards-grid, .timeline').forEach((container) => {
  const first = container.querySelector('.reveal');
  if (first) groupObserver.observe(first);
});

// ─── Active Nav Highlight ─────────────────────────────────
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');

const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((link) => {
          link.style.color = '';
          if (link.getAttribute('href') === `#${entry.target.id}`) link.style.color = 'var(--text)';
        });
      }
    });
  },
  { threshold: 0.4 }
);
sections.forEach((s) => sectionObserver.observe(s));

// ─── Nav Scroll Effect ────────────────────────────────────
const nav = document.querySelector('.nav');
window.addEventListener('scroll', () => {
  nav.style.background = window.scrollY > 40
    ? 'rgba(10, 10, 15, 0.95)'
    : 'rgba(10, 10, 15, 0.75)';
}, { passive: true });

// ─── Smooth Scroll ────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const target = document.querySelector(anchor.getAttribute('href'));
    if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
});

// ─── Hero parallax ───────────────────────────────────────
const heroVisual = document.querySelector('.hero-visual');
if (heroVisual) {
  window.addEventListener('scroll', () => {
    heroVisual.style.transform = `translateY(${window.scrollY * 0.1}px)`;
  }, { passive: true });
}
