/* =====================================================================
   ELEVATE — SHARED SITE SCRIPT
===================================================================== */

document.addEventListener("DOMContentLoaded", () => {

  /* One shared product shell keeps navigation and support links consistent. */
  const currentPage = location.pathname.split("/").pop() || "index.html";
  const header = document.querySelector(".site-header");
  if (header) {
    header.innerHTML = `<div class="container nav-wrap">
      <a href="index.html" class="brand"><span class="brand-mark"><i class="bi bi-rocket-takeoff-fill"></i></span> Elevate</a>
      <nav class="nav-links" id="navLinks" aria-label="Primary navigation"><a href="index.html" data-page="index.html">Home</a><a href="dashboard.html" data-page="dashboard.html">Dashboard</a><a href="resume-builder.html" data-page="resume-builder.html">Resume Builder</a><a href="career-advisor.html" data-page="career-advisor.html">Career Advisor</a><a href="job-search.html" data-page="job-search.html">Jobs</a><a href="application-tracker.html" data-page="application-tracker.html">Applications</a><a href="letter-generator.html" data-page="letter-generator.html">Letters</a><a href="copilot.html" data-page="copilot.html">Copilot</a></nav>
      <div class="nav-actions"><button class="theme-toggle" id="themeToggle" type="button" aria-label="Toggle theme"><i class="bi bi-moon-stars"></i></button><span data-auth-slot></span><button class="nav-toggle" id="navToggle" type="button" aria-label="Toggle navigation" aria-expanded="false" aria-controls="navLinks"><i class="bi bi-list"></i></button></div>
    </div>`;
  }
  let footer = document.querySelector(".site-footer");
  if (!footer) {
    footer = document.createElement("footer");
    footer.className = "site-footer";
    document.body.insertBefore(footer, document.querySelector("script"));
  }
  footer.innerHTML = `<div class="container"><div class="footer-grid"><div class="footer-brand"><a href="index.html" class="brand" style="color:#fff"><span class="brand-mark"><i class="bi bi-rocket-takeoff-fill"></i></span> Elevate</a><p>Build your resume. Discover opportunities. Elevate your career.</p><div class="social-row"><a href="https://github.com/meghanapadi8-eng/Elevate--second-project" target="_blank" rel="noopener noreferrer" aria-label="Elevate on GitHub"><i class="bi bi-github"></i></a></div></div><div><h5>Tools</h5><ul><li><a href="resume-builder.html">Resume Builder</a></li><li><a href="career-advisor.html">Career Advisor</a></li><li><a href="career-gap.html">Career Gap Guidance</a></li><li><a href="portfolio-builder.html">Portfolio Builder</a></li><li><a href="job-search.html">Job Search</a></li><li><a href="application-tracker.html">Applications</a></li></ul></div><div><h5>Company</h5><ul><li><a href="index.html#about">About</a></li><li><a href="index.html#features">Features</a></li><li><a href="index.html#how-it-works">How it works</a></li></ul></div><div><h5>Support</h5><ul><li><a href="https://github.com/meghanapadi8-eng/Elevate--second-project/issues" target="_blank" rel="noopener noreferrer">Help</a></li><li><a href="privacy.html">Privacy Policy</a></li><li><a href="terms.html">Terms of Service</a></li></ul></div></div><div class="footer-bottom"><span>&copy; <span class="current-year"></span> Elevate. All rights reserved.</span><span>Your career data stays under your control.</span></div></div>`;

  /* Accessibility: keyboard-friendly skip link */
  let main = document.querySelector("main, #home");
  if (!main) {
    const firstSection = document.querySelector("body > section");
    if (firstSection) {
      main = document.createElement("main");
      firstSection.before(main);
      let node = firstSection;
      while (node && node !== footer) {
        const next = node.nextSibling;
        if (node.nodeType === Node.ELEMENT_NODE && !node.matches("section")) break;
        main.appendChild(node);
        node = next;
      }
    }
  }
  if (main && !document.querySelector(".skip-link")) {
    if (!main.id) main.id = "main-content";
    const skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = "#" + main.id;
    skip.textContent = "Skip to main content";
    document.body.prepend(skip);
  }

  /* Mobile nav toggle */
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => {
      links.classList.toggle("open");
      const icon = toggle.querySelector("i");
      const open = links.classList.contains("open");
      toggle.setAttribute("aria-expanded", open);
      if (icon) icon.className = open ? "bi bi-x-lg" : "bi bi-list";
    });
    links.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
      links.classList.remove("open");
      const icon = toggle.querySelector("i");
      if (icon) icon.className = "bi bi-list";
    }));
  }

  /* Highlight active nav link based on current page */
  const current = currentPage;
  document.querySelectorAll(".nav-links a[data-page]").forEach(a => {
    if (a.dataset.page === current) {
      a.classList.add("active");
      a.setAttribute("aria-current", "page");
    }
  });

  /* Keep form controls understandable when older pages use visual-only labels. */
  document.querySelectorAll("label:not([for])").forEach(label => {
    const control = label.parentElement?.querySelector("input:not([type=hidden]), select, textarea");
    if (control?.id && !control.hasAttribute("aria-label") && !control.hasAttribute("aria-labelledby")) {
      label.htmlFor = control.id;
    }
  });

  /* Header shadow on scroll */
  if (header) {
    const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Scroll-reveal animation */
  const revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(el => io.observe(el));
  }

  /* Smooth-scroll for on-page anchors */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length > 1) {
        const target = document.querySelector(id);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  });


  /* Persistent light/dark theme */
  const themeToggle = document.getElementById("themeToggle");
  const savedTheme = localStorage.getItem("elevate-theme");
  const applyTheme = (theme) => {
    const dark = theme === "dark";
    document.body.classList.toggle("theme-dark", dark);
    if (themeToggle) {
      themeToggle.innerHTML = dark
        ? '<i class="bi bi-sun-fill"></i><span class="visually-hidden">Switch to light mode</span>'
        : '<i class="bi bi-moon-stars"></i><span class="visually-hidden">Switch to dark mode</span>';
      themeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      themeToggle.setAttribute("title", dark ? "Switch to light mode" : "Switch to dark mode");
    }
  };
  applyTheme(savedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = document.body.classList.contains("theme-dark") ? "light" : "dark";
      localStorage.setItem("elevate-theme", next);
      applyTheme(next);
    });
  }

  /* Reading progress + accessible back-to-top control */
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.appendChild(progress);

  const topButton = document.createElement("button");
  topButton.className = "back-to-top";
  topButton.type = "button";
  topButton.setAttribute("aria-label", "Back to top");
  topButton.title = "Back to top";
  topButton.innerHTML = '<i class="bi bi-arrow-up"></i>';
  document.body.appendChild(topButton);

  const updateScrollUI = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable > 0 ? Math.min(100, Math.max(0, window.scrollY / scrollable * 100)) : 0;
    progress.style.width = percent + "%";
    topButton.classList.toggle("show", window.scrollY > 420);
  };
  window.addEventListener("scroll", updateScrollUI, { passive: true });
  updateScrollUI();
  topButton.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* Lightweight command palette — press / or Ctrl/Cmd + K */
  if (!document.querySelector(".command-palette")) {
    const palette = document.createElement("div");
    palette.className = "command-palette";
    palette.innerHTML = `<div class="command-backdrop"></div><div class="command-dialog" role="dialog" aria-modal="true" aria-label="Quick navigation"><div class="command-head"><i class="bi bi-search"></i><input id="commandInput" autocomplete="off" placeholder="Search Elevate tools..." aria-label="Search Elevate tools"><kbd>Esc</kbd></div><div class="command-results" id="commandResults"></div></div>`;
    document.body.appendChild(palette);
    const items=[
      ["Resume Builder","Build or edit your ATS-friendly resume","resume-builder.html","bi-file-earmark-person"],
      ["Job Search","Find live opportunities and track applications","job-search.html","bi-briefcase"],
      ["Career","Explore career directions and build a 30-day plan","career-advisor.html","bi-compass"],
      ["Letter Generator","Create a polished application letter","letter-generator.html","bi-envelope-paper"],
      ["Dashboard","Open your career workspace","dashboard.html","bi-grid-1x2"],
      ["Interview Prep","Prepare for interviews with focused questions","interview.html","bi-mic"],
      ["Career Gap Guidance","Separate missing skills from missing proof","career-gap.html","bi-signpost-split"],
      ["Portfolio Builder","Create a portfolio from your existing resume","portfolio-builder.html","bi-window"]
    ];
    const input=palette.querySelector("#commandInput"), results=palette.querySelector("#commandResults");
    let lastFocus=null;
    const render=(q="")=>{const filtered=items.filter(x=>(x[0]+x[1]).toLowerCase().includes(q.toLowerCase()));results.innerHTML=filtered.map((x,i)=>`<a class="command-item" href="${x[2]}"><span class="command-item-icon"><i class="bi ${x[3]}"></i></span><span><strong>${x[0]}</strong><small>${x[1]}</small></span><i class="bi bi-arrow-up-right"></i></a>`).join("")||'<div class="command-empty">No matching tool found.</div>';};
    const open=()=>{lastFocus=document.activeElement;palette.classList.add("show");render();setTimeout(()=>input.focus(),30);};
    const close=()=>{palette.classList.remove("show");if(lastFocus?.focus)lastFocus.focus();};
    render();
    document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();open();} else if(e.key==="/" && !/[input|textarea|select]/i.test(e.target.tagName)){e.preventDefault();open();} else if(e.key==="Escape"&&palette.classList.contains("show")){e.preventDefault();close();} else if(e.key==="Tab"&&palette.classList.contains("show")){const focusable=[...palette.querySelectorAll('input,a[href],button:not([disabled])')].filter(el=>el.offsetParent!==null);const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
    palette.querySelector(".command-backdrop").addEventListener("click",close);
    input.addEventListener("input",()=>render(input.value));
  }

  /* A short, dismissible first-run orientation. It never blocks the product. */
  const tourKey = "elevate-onboarding-complete";
  if (!localStorage.getItem(tourKey) && !document.querySelector(".onboarding-card")) {
    const tour = document.createElement("section");
    tour.className = "onboarding-card";
    tour.setAttribute("aria-labelledby", "onboardingTitle");
    tour.innerHTML = `<div><span class="onboarding-kicker">WELCOME TO ELEVATE</span><h2 id="onboardingTitle">Your career workspace, in three steps</h2><ol><li>Build or import your resume.</li><li>Find a role and tailor your application.</li><li>Track follow-ups and prepare for interviews.</li></ol></div><div class="onboarding-actions"><a class="btn btn-primary btn-sm" href="resume-builder.html">Start with my resume</a><button class="btn btn-outline-primary btn-sm" type="button" data-dismiss-onboarding>Got it</button></div>`;
    (document.querySelector("main") || document.body).prepend(tour);
    tour.querySelector("[data-dismiss-onboarding]").addEventListener("click", () => {
      localStorage.setItem(tourKey, "true");
      tour.remove();
    });
  }

  /* Footer year */
  document.querySelectorAll(".current-year").forEach(el => el.textContent = new Date().getFullYear());
});

/* Keep the shell usable during brief network interruptions. Registration is
   deliberately non-blocking and never delays the first render. */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // Offline support is an enhancement; the online application still works.
    });
  });
}

/* Global toast helper, available to every page script */
function showToast(message, icon = "bi-check-circle-fill") {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.setAttribute("aria-atomic", "true");
    document.body.appendChild(toast);
  }
  toast.replaceChildren();
  const iconElement = document.createElement("i");
  iconElement.className = `bi ${String(icon).replace(/[^a-z0-9 -]/gi, "")}`;
  const text = document.createElement("span");
  text.textContent = String(message ?? "");
  toast.append(iconElement, text);
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

document.addEventListener("DOMContentLoaded", async () => {
  const profileSide = document.querySelector(".profile-side");
  if (!profileSide || !window.ElevateAuth?.token()) return;
  const card = document.createElement("div");
  card.className = "profile-card";
  card.innerHTML = '<div class="card-head"><div><span class="panel-eyebrow">Account security</span><h2>Sign-in methods</h2></div><i class="bi bi-shield-check"></i></div><p class="card-copy" data-google-status>Checking linked accounts…</p><button type="button" class="btn btn-outline-primary w-100" data-link-google disabled><i class="bi bi-google me-2"></i><span>Checking Google…</span></button>';
  profileSide.prepend(card);
  const status = card.querySelector("[data-google-status]");
  const button = card.querySelector("[data-link-google]");
  const params = new URLSearchParams(location.hash.slice(1));
  const oauthError = params.get("oauth_error"), exchangeCode = params.get("oauth_exchange");
  if (oauthError || exchangeCode) {
    history.replaceState(null, "", location.pathname + location.search);
    if (oauthError) status.textContent = oauthError;
    else try {
      const response = await ElevateAuth.request("/auth/google/exchange", { method: "POST", body: JSON.stringify({ code: exchangeCode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Google linking could not be completed.");
      ElevateAuth.setSession(data); status.textContent = "Google was linked successfully.";
    } catch (error) { status.textContent = error.message || "Google linking could not be completed."; }
  }
  try {
    const [configuration, identities] = await Promise.all([ElevateAuth.request("/auth/google/status"), ElevateAuth.request("/auth/identities")]);
    const configData = await configuration.json(), identityData = await identities.json();
    const google = identityData.identities?.find(identity => identity.provider === "google");
    if (google) { status.textContent = `Google is linked as ${google.provider_email}.`; button.remove(); return; }
    button.disabled = !configData.enabled;
    button.querySelector("span").textContent = configData.enabled ? "Link Google account" : "Google linking is not configured";
    if (!configData.enabled) status.textContent = "Email and password sign-in remains available.";
  } catch { status.textContent = "Sign-in methods could not be loaded."; button.querySelector("span").textContent = "Google linking is unavailable"; }
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const response = await ElevateAuth.request("/auth/google/start", { method: "POST", body: JSON.stringify({ mode: "link" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start Google linking.");
      location.assign(data.authorization_url);
    } catch (error) { status.textContent = error.message || "Could not start Google linking."; button.disabled = false; }
  });
});
