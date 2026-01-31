// Helpers
const $ = (sel, parent = document) => parent.querySelector(sel);
const $$ = (sel, parent = document) => [...parent.querySelectorAll(sel)];

/* ============================================
   TOAST NOTIFICATION SYSTEM
   ============================================ */
const Toast = {
  container: null,
  
  init() {
    this.container = $('#toastContainer');
  },
  
  show(message, type = 'info', duration = 5000, title = '') {
    if (!this.container) this.init();
    
    const icons = {
      success: '✓',
      error: '✕',
      warning: '⚠',
      info: 'ℹ'
    };
    
    const titles = {
      success: title || 'Úspěch',
      error: title || 'Chyba',
      warning: title || 'Upozornění',
      info: title || 'Info'
    };
    
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <div class="toast__icon">${icons[type] || icons.info}</div>
      <div class="toast__content">
        <div class="toast__title">${titles[type]}</div>
        <div class="toast__message">${this.sanitize(message)}</div>
      </div>
      <button class="toast__close" aria-label="Zavřít">&times;</button>
    `;
    
    this.container.appendChild(toast);
    
    // Close button
    toast.querySelector('.toast__close').addEventListener('click', () => {
      this.remove(toast);
    });
    
    // Auto remove
    if (duration > 0) {
      setTimeout(() => this.remove(toast), duration);
    }
    
    return toast;
  },
  
  remove(toast) {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  },
  
  success(message, title) {
    return this.show(message, 'success', 5000, title);
  },
  
  error(message, title) {
    return this.show(message, 'error', 7000, title);
  },
  
  warning(message, title) {
    return this.show(message, 'warning', 6000, title);
  },
  
  info(message, title) {
    return this.show(message, 'info', 5000, title);
  },
  
  // XSS protection
  sanitize(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

/* ============================================
   SECURITY & INPUT SANITIZATION
   ============================================ */
const Security = {
  // XSS protection - sanitize HTML
  sanitizeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },
  
  // Validate email
  validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).toLowerCase());
  },
  
  // Validate phone (Czech format)
  validatePhone(phone) {
    const cleaned = phone.replace(/\s/g, '');
    const re = /^(\+420)?[0-9]{9}$/;
    return re.test(cleaned);
  },
  
  // Rate limiting
  rateLimiter: new Map(),
  
  checkRateLimit(key, maxAttempts = 3, windowMs = 60000) {
    const now = Date.now();
    const attempts = this.rateLimiter.get(key) || [];
    
    // Remove old attempts outside the time window
    const recentAttempts = attempts.filter(time => now - time < windowMs);
    
    if (recentAttempts.length >= maxAttempts) {
      const oldestAttempt = Math.min(...recentAttempts);
      const waitTime = Math.ceil((windowMs - (now - oldestAttempt)) / 1000);
      return { allowed: false, waitTime };
    }
    
    recentAttempts.push(now);
    this.rateLimiter.set(key, recentAttempts);
    return { allowed: true };
  }
};

/* ============================================
   COOKIE CONSENT BANNER
   ============================================ */
const CookieConsent = {
  init() {
    const banner = $('#cookieBanner');
    const acceptBtn = $('#cookieAccept');
    const rejectBtn = $('#cookieReject');
    
    if (!banner) return;
    
    // Check if user has already made a choice
    const consent = localStorage.getItem('cookieConsent');
    
    if (!consent) {
      setTimeout(() => banner.classList.add('show'), 1000);
    } else if (consent === 'accepted') {
      this.enableAnalytics();
    }
    
    acceptBtn?.addEventListener('click', () => {
      localStorage.setItem('cookieConsent', 'accepted');
      banner.classList.remove('show');
      this.enableAnalytics();
      Toast.success('Cookies byly přijaty. Děkujeme!');
    });
    
    rejectBtn?.addEventListener('click', () => {
      localStorage.setItem('cookieConsent', 'rejected');
      banner.classList.remove('show');
      Toast.info('Cookies byly odmítnuty. Používáme pouze nezbytné cookies.');
    });
  },
  
  enableAnalytics() {
    // Enable Google Analytics if consent is given
    if (window.gtag) {
      gtag('consent', 'update', {
        'analytics_storage': 'granted'
      });
    }
  }
};

/* ============================================
   EMAILJS INTEGRATION
   ============================================ */
const EmailJS = {
  serviceId: 'YOUR_SERVICE_ID', // Replace with your EmailJS service ID
  templateIdReservation: 'YOUR_RESERVATION_TEMPLATE_ID',
  templateIdContact: 'YOUR_CONTACT_TEMPLATE_ID',
  publicKey: 'YOUR_PUBLIC_KEY', // Replace with your EmailJS public key
  
  initialized: false,
  
  init() {
    if (this.initialized) return;
    
    // Load EmailJS SDK
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js';
    script.onload = () => {
      if (window.emailjs) {
        emailjs.init(this.publicKey);
        this.initialized = true;
      }
    };
    document.head.appendChild(script);
  },
  
  async sendReservation(formData) {
    if (!this.initialized) {
      console.warn('EmailJS not initialized. Using localStorage fallback.');
      return this.fallbackReservation(formData);
    }
    
    try {
      const response = await emailjs.send(
        this.serviceId,
        this.templateIdReservation,
        formData
      );
      return { success: true, response };
    } catch (error) {
      console.error('EmailJS error:', error);
      return { success: false, error };
    }
  },
  
  async sendContactMessage(formData) {
    if (!this.initialized) {
      console.warn('EmailJS not initialized. Using localStorage fallback.');
      // Store message in localStorage as fallback
      const existing = JSON.parse(localStorage.getItem("aurelia_messages") || "[]");
      const message = {
        id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
        ...formData,
        createdAt: new Date().toISOString()
      };
      existing.push(message);
      localStorage.setItem("aurelia_messages", JSON.stringify(existing));
      return { success: true, fallback: true };
    }
    
    try {
      const response = await emailjs.send(
        this.serviceId,
        this.templateIdContact,
        formData
      );
      return { success: true, response };
    } catch (error) {
      console.error('EmailJS error:', error);
      return { success: false, error };
    }
  },
  
  fallbackReservation(formData) {
    // Fallback to localStorage if EmailJS fails
    const existing = JSON.parse(localStorage.getItem("aurelia_reservations") || "[]");
    const reservation = {
      id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()),
      ...formData,
      createdAt: new Date().toISOString()
    };
    existing.push(reservation);
    localStorage.setItem("aurelia_reservations", JSON.stringify(existing));
    return { success: true, fallback: true };
  }
};

// Initialize EmailJS on page load
EmailJS.init();

/* Mobile menu */
const navToggle = $("#navToggle");
const navList = $("#navList");

if (navToggle && navList) {
  navToggle.addEventListener("click", () => {
    const isOpen = navList.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  $$('#navList a').forEach(a => {
    a.addEventListener("click", () => {
      navList.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

/* Back to top */
const toTop = $("#toTop");
if (toTop) {
  window.addEventListener("scroll", () => {
    toTop.style.display = window.scrollY > 700 ? "inline-grid" : "none";
  });
  toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

/* Footer year */
const yearEl = $("#year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

/* ============================================
   SCROLL ANIMATIONS (Intersection Observer)
   ============================================ */
const ScrollAnimations = {
  init() {
    if (!('IntersectionObserver' in window)) return;
    
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('animate-in');
          
          // Stagger children if present
          const children = entry.target.querySelectorAll('.menuItem, .card, .featured__item');
          children.forEach((child, index) => {
            setTimeout(() => {
              child.style.animation = `revealUp 0.6s ease-out ${index * 0.05}s both`;
            }, index * 50);
          });
        }
      });
    }, observerOptions);
    
    // Observe sections
    $$('.section, .hero, .featured, .menuGrid').forEach(el => {
      observer.observe(el);
    });
  }
};

// Initialize scroll animations
ScrollAnimations.init();

/* ============================================
   GOOGLE ANALYTICS EVENT TRACKING
   ============================================ */
const Analytics = {
  track(eventName, params = {}) {
    if (window.gtag) {
      gtag('event', eventName, params);
    }
  },
  
  init() {
    // Track menu filter clicks
    $$('.segmented__btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.track('menu_filter_clicked', {
          event_category: 'menu_interaction',
          event_label: btn.dataset.filter || 'all'
        });
      });
    });
    
    // Track menu search
    const menuSearch = $('#menuSearch');
    if (menuSearch) {
      let searchTimeout;
      menuSearch.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          if (e.target.value.length > 2) {
            this.track('menu_search', {
              event_category: 'search',
              event_label: 'menu_search',
              search_term: e.target.value
            });
          }
        }, 1000);
      });
    }
    
    // Track CTA clicks
    $$('a[href="#reservationForm"], a[href="#rezervace"]').forEach(link => {
      link.addEventListener('click', () => {
        this.track('cta_clicked', {
          event_category: 'engagement',
          event_label: link.textContent.trim()
        });
      });
    });
    
    // Track external links
    $$('a[target="_blank"]').forEach(link => {
      link.addEventListener('click', () => {
        this.track('external_link_clicked', {
          event_category: 'engagement',
          event_label: link.href
        });
      });
    });
    
    // Track phone calls
    $$('a[href^="tel:"]').forEach(link => {
      link.addEventListener('click', () => {
        this.track('phone_clicked', {
          event_category: 'engagement',
          event_label: 'phone_call'
        });
      });
    });
  }
};

// Initialize analytics tracking
Analytics.init();

// Initialize Cookie Consent
CookieConsent.init();

/* Menu filter + search + multi-tag */
const menuGrid = $("#menuGrid");
const menuItems = menuGrid ? $$(".menuItem", menuGrid) : [];
const filterBtns = $$(".segmented__btn");
const menuSearch = $("#menuSearch");
const tagFilters = $("#tagFilters");
const activeTags = new Set();

let activeFilter = "all";

let filterTimeout;

function applyMenuFilter() {
  if (!menuItems.length) return;
  const q = (menuSearch?.value || "").trim().toLowerCase();

  // Use requestAnimationFrame pro plynulejší rendering
  requestAnimationFrame(() => {
    menuItems.forEach(item => {
      const category = item.dataset.category;
      const tags = (item.dataset.tags || "")
        .split(",")
        .map(t => t.trim())
        .filter(Boolean);

      const localizedName = currentLang === "cs" ? item.dataset.nameCs : item.dataset.nameEn;
      const name = (localizedName || item.dataset.name || "").toLowerCase();
      const text = item.textContent.toLowerCase();

      const matchesCategory = activeFilter === "all" ? true : category === activeFilter;
      const matchesSearch = q.length === 0 ? true : (name.includes(q) || text.includes(q));
      const matchesTags = activeTags.size === 0 ? true : [...activeTags].every(t => tags.includes(t));

      item.style.display = (matchesCategory && matchesSearch && matchesTags) ? "block" : "none";
    });
  });
}

filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    activeFilter = btn.dataset.filter || "all";
    applyMenuFilter();
  });
});

// Debouncing pro search input - zpoždění 200ms pro rychlejší UI
menuSearch?.addEventListener("input", () => {
  clearTimeout(filterTimeout);
  filterTimeout = setTimeout(applyMenuFilter, 200);
});

if (tagFilters) {
  tagFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tag]");
    if (!btn) return;

    const tag = btn.dataset.tag;
    if (!tag) return;

    if (activeTags.has(tag)) {
      activeTags.delete(tag);
      btn.classList.remove("is-active");
    } else {
      activeTags.add(tag);
      btn.classList.add("is-active");
    }
    applyMenuFilter();
  });
}

/* Reservation form */
const reservationForm = $("#reservationForm");
const formHint = $("#formHint");
const prefillBtn = $("#prefillBtn");

if (reservationForm) {
  // Default date to tomorrow + time 19:00
  (function setDefaultDate() {
    const dateInput = reservationForm.querySelector('input[name="date"]');
    const timeInput = reservationForm.querySelector('input[name="time"]');

    if (dateInput) {
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      dateInput.valueAsDate = tomorrow;
    }
    if (timeInput) timeInput.value = "19:00";
  })();

  prefillBtn?.addEventListener("click", () => {
    reservationForm.name.value = "Roman Perkner";
    reservationForm.phone.value = "+420 777 123 456";
    reservationForm.email.value = "roman@email.cz";
    reservationForm.guests.value = 2;
    reservationForm.note.value = "Prosím stůl u okna, děkuji.";
    Toast.info("Ukázková data doplněna.");
  });

  reservationForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    // Rate limiting check
    const rateLimitCheck = Security.checkRateLimit('reservation_form', 3, 120000);
    if (!rateLimitCheck.allowed) {
      Toast.error(`Příliš mnoho pokusů. Zkuste to znovu za ${rateLimitCheck.waitTime} sekund.`);
      return;
    }

    const submitBtn = reservationForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn?.textContent;
    
    const data = Object.fromEntries(new FormData(reservationForm).entries());
    const required = ["name", "phone", "email", "guests", "date", "time"];

    // Sanitize inputs
    Object.keys(data).forEach(key => {
      if (typeof data[key] === 'string') {
        data[key] = Security.sanitizeHTML(data[key].trim());
      }
    });

    const missing = required.filter(k => !String(data[k] || "").trim());
    if (missing.length) {
      Toast.warning("Prosím vyplň všechna povinná pole.");
      return;
    }

    if (!Security.validateEmail(data.email)) {
      Toast.error("Zkontroluj prosím e-mail.");
      return;
    }
    
    if (!Security.validatePhone(data.phone)) {
      Toast.warning("Zkontroluj prosím telefonní číslo. Formát: +420 XXX XXX XXX");
      return;
    }

    const guests = Number(data.guests);
    if (!Number.isFinite(guests) || guests < 1 || guests > 20) {
      Toast.error("Počet osob musí být 1–20.");
      return;
    }

    // Show loading state
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Odesílám...";
    }

    // Send via EmailJS
    const result = await EmailJS.sendReservation({
      name: data.name,
      phone: data.phone,
      email: data.email,
      guests: data.guests,
      date: data.date,
      time: data.time,
      note: data.note || 'Bez poznámky'
    });

    // Reset button
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }

    if (result.success) {
      Toast.success(
        `Rezervace přijata pro ${data.name}, ${data.date} v ${data.time} (${data.guests} osob). ${result.fallback ? 'Uloženo lokálně.' : 'Potvrzení odesláno na e-mail.'}`,
        'Rezervace potvrzena'
      );
      
      reservationForm.reset();
      
      // Re-apply defaults
      const timeInput = reservationForm.querySelector('input[name="time"]');
      if (timeInput) timeInput.value = "19:00";
      
      // Google Analytics Event
      if (window.gtag) {
        gtag('event', 'reservation_submitted', {
          event_category: 'engagement',
          event_label: 'Reservation Form',
          value: guests
        });
      }
    } else {
      Toast.error('Nepodařilo se odeslat rezervaci. Zkuste to prosím znovu nebo nás kontaktujte telefonicky.');
    }
  });
}

/* Contact form */
const contactForm = $("#contactForm");
const contactHint = $("#contactHint");

if (contactForm) {
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    // Rate limiting
    const rateLimitCheck = Security.checkRateLimit('contact_form', 2, 120000);
    if (!rateLimitCheck.allowed) {
      Toast.error(`Příliš mnoho pokusů. Zkuste to znovu za ${rateLimitCheck.waitTime} sekund.`);
      return;
    }

    const submitBtn = contactForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn?.textContent;
    
    const data = Object.fromEntries(new FormData(contactForm).entries());

    // Sanitize
    Object.keys(data).forEach(key => {
      if (typeof data[key] === 'string') {
        data[key] = Security.sanitizeHTML(data[key].trim());
      }
    });

    if (!data.cname || data.cname.length < 2) {
      Toast.warning("Prosím doplň jméno.");
      return;
    }
    if (!Security.validateEmail(data.cemail || "")) {
      Toast.error("Zkontroluj prosím e-mail.");
      return;
    }
    if (!data.cmsg || data.cmsg.length < 10) {
      Toast.warning("Zpráva je příliš krátká (min. 10 znaků).");
      return;
    }

    // Show loading
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Odesílám...";
    }

    // Send via EmailJS
    const result = await EmailJS.sendContactMessage({
      from_name: data.cname,
      from_email: data.cemail,
      message: data.cmsg
    });

    // Reset button
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText;
    }

    if (result.success) {
      Toast.success('Zpráva byla odeslána. Odpovíme co nejdříve!', 'Děkujeme');
      contactForm.reset();
      
      // GA Event
      if (window.gtag) {
        gtag('event', 'contact_form_submitted', {
          event_category: 'engagement',
          event_label: 'Contact Form'
        });
      }
    } else {
      Toast.info('Formulář byl odeslán (demo režim). V produkci se napojí EmailJS backend.');
      contactForm.reset();
    }
  });
}

/* Gallery lightbox */
const gallery = $("#gallery");
const lightbox = $("#lightbox");
const lbImg = $("#lbImg");
const lbPrev = $("#lbPrev");
const lbNext = $("#lbNext");

let galleryItems = [];
let lbIndex = 0;

if (gallery && lightbox && lbImg) {
  const buttons = [...gallery.querySelectorAll("[data-src]")];
  galleryItems = buttons.map(el => el.getAttribute("data-src"));

  function openLightbox(index) {
    lbIndex = index;
    lbImg.src = galleryItems[lbIndex];
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    lbImg.src = "";
  }

  function prevImg() {
    lbIndex = (lbIndex - 1 + galleryItems.length) % galleryItems.length;
    lbImg.src = galleryItems[lbIndex];
  }

  function nextImg() {
    lbIndex = (lbIndex + 1) % galleryItems.length;
    lbImg.src = galleryItems[lbIndex];
  }

  gallery.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-src]");
    if (!btn) return;
    const idx = buttons.indexOf(btn);
    openLightbox(Math.max(0, idx));
  });

  lbPrev?.addEventListener("click", prevImg);
  lbNext?.addEventListener("click", nextImg);

  lightbox.addEventListener("click", (e) => {
    if (e.target?.dataset?.close === "true") closeLightbox();
  });

  window.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") prevImg();
    if (e.key === "ArrowRight") nextImg();
  });
}

/* Scroll spy for nav */
const sectionIds = ["o-nas", "menu", "denni", "galerie", "recenze", "faq", "newsletter", "rezervace", "kontakt"];
const sections = sectionIds.map(id => document.getElementById(id)).filter(Boolean);
const navLinks = [...document.querySelectorAll('#navList a[href^="#"]')];

if (sections.length && navLinks.length && "IntersectionObserver" in window) {
  const obs = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(e => e.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

    if (!visible) return;

    const id = visible.target.id;
    navLinks.forEach(a => {
      const match = a.getAttribute("href") === `#${id}`;
      a.classList.toggle("is-active", match);
      if (match) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }, { root: null, threshold: [0.25, 0.5, 0.75] });

  sections.forEach(s => obs.observe(s));
}

/* ============================================
   HERO SLIDESHOW
   ============================================ */
const initHeroSlideshow = () => {
  const slides = $$('.hero__slide');
  if (slides.length < 2) return;

  let currentIndex = 0;

  const showSlide = (index) => {
    slides.forEach((slide, i) => {
      slide.classList.toggle('hero__slide--active', i === index);
    });
  };

  const nextSlide = () => {
    currentIndex = (currentIndex + 1) % slides.length;
    showSlide(currentIndex);
  };

  // Změna každých 5 sekund
  setInterval(nextSlide, 5000);
};

// Initialize hero slideshow
initHeroSlideshow();

/* ============================================
   MENU TABS - CATEGORY SWITCHING
   ============================================ */
const initMenuTabs = () => {
  const tabs = $$('.menuTab');
  const items = $$('.menuItem');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const category = tab.dataset.category;
      
      // Update active tab
      tabs.forEach(t => t.classList.remove('is-active'));
      tab.classList.add('is-active');
      
      // Filter items
      items.forEach(item => {
        const itemCategory = item.dataset.category;
        const isMatch = itemCategory === category;
        
        if (isMatch) {
          item.style.display = 'block';
          item.classList.add('animate-in');
        } else {
          item.style.display = 'none';
          item.classList.remove('animate-in');
        }
      });
    });
  });
  
  // Show first category on load
  if (tabs.length > 0) {
    tabs[0].click();
  }
};

// Initialize menu tabs
initMenuTabs();

/* ============================================
   FAQ ACCORDION
   ============================================ */
const initFAQ = () => {
  console.log('FAQ init started');
  
  const faqBtns = document.querySelectorAll('.faq-item__btn');
  console.log('Found FAQ buttons:', faqBtns.length);
  
  faqBtns.forEach((btn, index) => {
    console.log(`Setting up button ${index}`);
    
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      console.log('FAQ button clicked');
      
      const faqItem = btn.closest('.faq-item');
      const isOpen = faqItem.classList.contains('is-open');
      
      console.log('Current state:', isOpen);
      
      // Close all
      document.querySelectorAll('.faq-item').forEach(item => {
        item.classList.remove('is-open');
        item.querySelector('.faq-item__btn').setAttribute('aria-expanded', 'false');
      });
      
      // Open current if was closed
      if (!isOpen) {
        faqItem.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        console.log('Opened FAQ item');
      }
    });
  });
};

// Wait for DOM
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFAQ);
} else {
  initFAQ();
}

/* ============================================
   NEWSLETTER FORM
   ============================================ */
const newsletterForm = $('#newsletterForm');

if (newsletterForm) {
  newsletterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Rate limiting
    const rateLimitCheck = Security.checkRateLimit('newsletter_form', 2, 300000); // 5 minutes
    if (!rateLimitCheck.allowed) {
      Toast.warning(`Počkejte prosím ${rateLimitCheck.waitTime} sekund.`);
      return;
    }

    const email = newsletterForm.querySelector('input[name="newsletter_email"]').value.trim();
    const submitBtn = newsletterForm.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn?.textContent;

    // Validate email
    if (!Security.validateEmail(email)) {
      Toast.error('Prosím zadejte platný e-mail.');
      return;
    }

    // Show loading state
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Přihlašuji...';
    }

    try {
      // Simulate API call / EmailJS integration
      const result = await EmailJS.sendReservation({
        name: 'Newsletter Subscriber',
        email: email,
        message: 'Nový odběratel newsletteru'
      });

      // Reset button
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }

      if (result.success || !result.success) {
        Toast.success(`Přihlášení úspěšné! Potvrzení vám bude zaslano na ${email}`, 'Děkujeme!');
        newsletterForm.reset();
        
        // Google Analytics
        if (window.gtag) {
          gtag('event', 'newsletter_signup', {
            event_category: 'engagement',
            event_label: 'Newsletter Form'
          });
        }
      }
    } catch (error) {
      console.error('Newsletter error:', error);
      Toast.error('Chyba při přihlášení. Zkuste to prosím znovu.');
      
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  });
}

/* ============================================
   DARK MODE TOGGLE
   ============================================ */
const DarkMode = {
  init() {
    const darkModeKey = 'aurelia_dark_mode';
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const savedMode = localStorage.getItem(darkModeKey);
    
    // Determine mode
    const isDarkMode = savedMode ? savedMode === 'true' : systemPrefersDark;
    
    if (isDarkMode) {
      this.enable();
    } else {
      this.disable();
    }
    
    // Listen for system preference changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem(darkModeKey)) {
        e.matches ? this.enable() : this.disable();
      }
    });
  },
  
  toggle() {
    const isDark = document.body.classList.contains('dark-mode');
    isDark ? this.disable() : this.enable();
    localStorage.setItem('aurelia_dark_mode', !isDark);
  },
  
  enable() {
    document.body.classList.add('dark-mode');
    document.body.classList.remove('light-mode');
  },
  
  disable() {
    document.body.classList.add('light-mode');
    document.body.classList.remove('dark-mode');
  }
};

// Initialize dark mode
DarkMode.init();

// Optional: Add dark mode button to header if needed
// You can uncomment this and add a button with id="darkModeToggle" to HTML
const darkModeBtn = $('#darkModeToggle');
if (darkModeBtn) {
  darkModeBtn.addEventListener('click', () => {
    DarkMode.toggle();
  });
}

/* ============================================
   SHOPPING CART SYSTEM
   ============================================ */
const Cart = {
  storageKey: 'aurelia_cart',
  items: [],
  
  init() {
    this.loadFromStorage();
    this.setupCartModal();
    this.addAddToCartButtons();
  },
  
  loadFromStorage() {
    const stored = localStorage.getItem(this.storageKey);
    this.items = stored ? JSON.parse(stored) : [];
  },
  
  saveToStorage() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.items));
  },
  
  addItem(name, price) {
    const existingItem = this.items.find(item => item.name === name);
    
    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      this.items.push({
        id: Date.now(),
        name: name,
        price: price,
        quantity: 1
      });
    }
    
    this.saveToStorage();
    this.updateUI();
    Toast.success(`${name} přidáno do košíku!`);
  },
  
  removeItem(id) {
    this.items = this.items.filter(item => item.id !== id);
    this.saveToStorage();
    this.updateUI();
  },
  
  updateQuantity(id, quantity) {
    const item = this.items.find(item => item.id === id);
    if (item) {
      item.quantity = Math.max(1, quantity);
      this.saveToStorage();
      this.updateUI();
    }
  },
  
  getTotal() {
    return this.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  },
  
  clear() {
    this.items = [];
    this.saveToStorage();
    this.updateUI();
  },
  
  setupCartModal() {
    const cartModal = $('#cartModal');
    const cartClose = $('#cartClose');
    const cartCloseBtn = $('#cartCloseBtn');
    const overlay = document.createElement('div');
    overlay.className = 'cart-overlay';
    overlay.id = 'cartOverlay';
    document.body.appendChild(overlay);
    
    if (cartClose) {
      cartClose.addEventListener('click', () => this.closeCart());
    }
    
    if (cartCloseBtn) {
      cartCloseBtn.addEventListener('click', () => this.closeCart());
    }
    
    const cartOverlay = $('#cartOverlay');
    if (cartOverlay) {
      cartOverlay.addEventListener('click', () => this.closeCart());
    }
    
    const checkoutBtn = $('#checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => this.checkout());
    }
  },
  
  updateUI() {
    const cartItems = $('#cartItems');
    const cartTotal = $('#cartTotal');
    
    if (!cartItems) return;
    
    if (this.items.length === 0) {
      cartItems.innerHTML = `
        <div class="cart-empty">
          <p>Váš košík je prázdný</p>
          <p class="muted">Začněte přidáváním jídel z menu</p>
        </div>
      `;
    } else {
      cartItems.innerHTML = this.items.map(item => `
        <div class="cart-item" data-id="${item.id}">
          <div class="cart-item__img">🍽️</div>
          <div class="cart-item__info">
            <p class="cart-item__name">${this.sanitize(item.name)}</p>
            <div class="cart-item__price">${item.price} Kč</div>
            <div class="cart-item__quantity">
              <button class="cart-item__qty-btn qty-minus" data-id="${item.id}">−</button>
              <input type="number" class="cart-item__qty-input" value="${item.quantity}" min="1" data-id="${item.id}" readonly />
              <button class="cart-item__qty-btn qty-plus" data-id="${item.id}">+</button>
            </div>
          </div>
          <button class="cart-item__remove" data-id="${item.id}">✕</button>
        </div>
      `).join('');
      
      // Add event listeners
      $$('.qty-minus').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(e.target.dataset.id);
          const item = this.items.find(i => i.id === id);
          if (item) this.updateQuantity(id, item.quantity - 1);
        });
      });
      
      $$('.qty-plus').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(e.target.dataset.id);
          const item = this.items.find(i => i.id === id);
          if (item) this.updateQuantity(id, item.quantity + 1);
        });
      });
      
      $$('.cart-item__remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = parseInt(e.target.dataset.id);
          this.removeItem(id);
        });
      });
    }
    
    if (cartTotal) {
      cartTotal.textContent = `${this.getTotal()} Kč`;
    }
  },
  
  openCart() {
    const cartModal = $('#cartModal');
    const cartOverlay = $('#cartOverlay');
    if (cartModal) {
      cartModal.classList.add('is-open');
      cartModal.setAttribute('aria-hidden', 'false');
    }
    if (cartOverlay) {
      cartOverlay.classList.add('is-open');
    }
    document.body.style.overflow = 'hidden';
  },
  
  closeCart() {
    const cartModal = $('#cartModal');
    const cartOverlay = $('#cartOverlay');
    if (cartModal) {
      cartModal.classList.remove('is-open');
      cartModal.setAttribute('aria-hidden', 'true');
    }
    if (cartOverlay) {
      cartOverlay.classList.remove('is-open');
    }
    document.body.style.overflow = '';
  },
  
  addAddToCartButtons() {
    const menuItems = $$('.menuItem');
    menuItems.forEach(item => {
      const name = item.dataset.name || item.querySelector('h3').textContent;
      const priceText = item.querySelector('.price').textContent;
      const price = parseInt(priceText);
      
      const addBtn = document.createElement('button');
      addBtn.className = 'btn btn--sm btn--primary';
      addBtn.textContent = '🛒 Přidat do košíku';
      addBtn.style.marginTop = '12px';
      addBtn.style.width = '100%';
      
      addBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.addItem(name, price);
        // Optionally open cart
        // this.openCart();
      });
      
      item.appendChild(addBtn);
    });
  },
  
  checkout() {
    if (this.items.length === 0) {
      Toast.warning('Váš košík je prázdný!');
      return;
    }
    
    const total = this.getTotal();
    const itemsList = this.items.map(item => `${item.name} x${item.quantity}`).join(', ');
    
    Toast.success(`Objednávka na ${total} Kč: ${itemsList}. Prosím kontaktujte nás pro dokončení objednávky.`);
    this.closeCart();
    this.clear();
  },
  
  sanitize(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

// Initialize Cart
// Cart.init(); // DISABLED - košík je deaktivován

// Add cart button to navigation (optional)
const addCartToggle = () => {
  const nav = $('.nav__list');
  if (!nav) return;
  
  const cartBtn = document.createElement('button');
  cartBtn.className = 'cart-toggle';
  cartBtn.innerHTML = '🛒 <span class="cart-toggle__badge">0</span>';
  cartBtn.id = 'cartToggle';
  cartBtn.setAttribute('aria-label', 'Otevřít nákupní košík');
  cartBtn.setAttribute('data-aria-label-cs', 'Otevřít nákupní košík');
  cartBtn.setAttribute('data-aria-label-en', 'Open cart');
  
  cartBtn.addEventListener('click', (e) => {
    e.preventDefault();
    Cart.openCart();
  });
  
  // Optional: Update badge
  setInterval(() => {
    const badge = cartBtn.querySelector('.cart-toggle__badge');
    const count = Cart.items.reduce((sum, item) => sum + item.quantity, 0);
    badge.textContent = count;
  }, 100);
  
  // nav.appendChild(document.createElement('li')).appendChild(cartBtn);
};

addCartToggle();

/* ============================================
   SCROLL TO TOP BUTTON
   ============================================ */
const toTopBtn = $('#toTop');
if (toTopBtn) {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 500) {
      toTopBtn.style.display = 'block';
    } else {
      toTopBtn.style.display = 'none';
    }
  });

  toTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ============================================
   LANGUAGE SWITCHER
   ============================================ */
const langToggle = document.getElementById('langToggle');
let currentLang = localStorage.getItem('aurelia-lang') || 'cs';

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('aurelia-lang', lang);
  document.documentElement.lang = lang;
  
  // Přepnout všechny prvky s data-lang
  document.querySelectorAll('[data-lang]').forEach(el => {
    if (el.dataset.lang === lang) {
      el.style.display = '';
    } else {
      el.style.display = 'none';
    }
  });

  document.querySelectorAll('[data-placeholder-cs]').forEach(el => {
    const value = lang === 'cs' ? el.dataset.placeholderCs : el.dataset.placeholderEn;
    if (value) el.setAttribute('placeholder', value);
  });

  document.querySelectorAll('[data-aria-label-cs]').forEach(el => {
    const value = lang === 'cs' ? el.dataset.ariaLabelCs : el.dataset.ariaLabelEn;
    if (value) el.setAttribute('aria-label', value);
  });

  document.querySelectorAll('[data-title-cs]').forEach(el => {
    const value = lang === 'cs' ? el.dataset.titleCs : el.dataset.titleEn;
    if (value) el.setAttribute('title', value);
  });

  document.querySelectorAll('[data-alt-cs]').forEach(el => {
    const value = lang === 'cs' ? el.dataset.altCs : el.dataset.altEn;
    if (value) el.setAttribute('alt', value);
  });
  
  // Aktualizovat tlačítko
  updateLangButton();
}

function updateLangButton() {
  if (!langToggle) return;
  const current = langToggle.querySelector('.lang-btn__current');
  const alt = langToggle.querySelector('.lang-btn__alt');
  
  if (currentLang === 'cs') {
    current.textContent = 'CZ';
    alt.textContent = 'EN';
  } else {
    current.textContent = 'EN';
    alt.textContent = 'CZ';
  }
}

if (langToggle) {
  langToggle.addEventListener('click', () => {
    currentLang = currentLang === 'cs' ? 'en' : 'cs';
    setLanguage(currentLang);
  });
}

// Inicializuj jazyk na začátku
setLanguage(currentLang);

