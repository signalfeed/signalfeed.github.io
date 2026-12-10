(function () {
  "use strict";

  var head = document.querySelector(".site-head");
  var menuBtn = document.getElementById("menu-btn");
  var mobileNav = document.getElementById("mobile-nav");
  var progressBar = document.getElementById("progress-bar");

  /* Header state and reading progress ------------------------------------ */
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || window.pageYOffset;
      if (head) head.classList.toggle("is-scrolled", y > 6);
      if (progressBar) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? (y / max) * 100 : 0;
        progressBar.style.width = Math.min(100, Math.max(0, ratio)) + "%";
      }
      ticking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Logo returns to the hero --------------------------------------------- */
  var heroTop = document.getElementById("top");
  if (heroTop) {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll('a.brand[href="#top"]').forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        heroTop.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        if (history.replaceState) history.replaceState(null, "", "#top");
      });
    });
  }

  /* Mobile menu ---------------------------------------------------------- */
  function setMenu(open) {
    if (!menuBtn || !mobileNav) return;
    mobileNav.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", function () {
      setMenu(mobileNav.hidden);
    });

    mobileNav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !mobileNav.hidden) {
        setMenu(false);
        menuBtn.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (!mobileNav.hidden && head && !head.contains(event.target)) setMenu(false);
    });

    var wide = window.matchMedia("(min-width: 941px)");
    var closeOnWide = function (event) { if (event.matches) setMenu(false); };
    if (wide.addEventListener) wide.addEventListener("change", closeOnWide);
    else if (wide.addListener) wide.addListener(closeOnWide);
  }

  /* Deadline countdown --------------------------------------------------- */
  var countdown = document.getElementById("countdown");
  if (countdown) {
    var now = new Date();
    var todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    var dateUtc = Date.UTC(2027, 3, 26);
    var days = Math.round((dateUtc - todayUtc) / 86400000);

    if (days > 0) {
      countdown.textContent = String(days);
    } else {
      countdown.textContent = "0";
      var label = countdown.parentElement.querySelector(".count-label");
      if (label) label.textContent = "Date passed";
    }
  }

  /* The 907-dot field ---------------------------------------------------- */
  var field = document.getElementById("dot-field");
  if (field) {
    var PASSED = [188, 641];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < 907; i += 1) {
      var dot = document.createElement("span");
      dot.className = "dot" + (PASSED.indexOf(i) !== -1 ? " pass" : "");
      frag.appendChild(dot);
    }
    field.appendChild(frag);
  }

  /* Reveal on scroll ----------------------------------------------------- */
  var groups = [
    document.querySelectorAll(".stat"),
    document.querySelectorAll(".service"),
    document.querySelectorAll(".step"),
    document.querySelectorAll(".guide")
  ];

  groups.forEach(function (group) {
    Array.prototype.forEach.call(group, function (el, index) {
      el.style.transitionDelay = (index * 55) + "ms";
    });
  });

  var targets = document.querySelectorAll(
    ".section-head, .stat, .dot-panel, .service, .partner, .step, " +
    ".scope-card, .promise, .tool-grid > div, .guide, .cta-grid > div"
  );

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!reduced && "IntersectionObserver" in window) {
    Array.prototype.forEach.call(targets, function (el) {
      el.setAttribute("data-reveal", "");
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });

    Array.prototype.forEach.call(targets, function (el) {
      observer.observe(el);
    });
  } else {
    Array.prototype.forEach.call(targets, function (el) {
      el.classList.add("in");
    });
  }

  /* Year ----------------------------------------------------------------- */
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
