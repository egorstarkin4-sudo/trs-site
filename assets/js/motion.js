// TRS Portal — anime.js choreography (CSP-safe external script)
(function () {
  const hasAnime = () => typeof window.anime === 'function';

  function moveTabIndicator(btn, immediate) {
    const ind = document.getElementById('tab-indicator');
    if (!ind || !btn) return;
    const x = btn.offsetLeft;
    const w = btn.offsetWidth;
    if (immediate || !hasAnime()) {
      ind.style.transform = `translateX(${x}px)`;
      ind.style.width = `${w}px`;
      return;
    }
    anime.remove(ind);
    anime({
      targets: ind,
      translateX: x,
      width: w,
      duration: 320,
      easing: 'easeOutExpo'
    });
  }

  function runEntrance() {
    if (!hasAnime()) return;

    // 1. Background subtle cinema reveal
    const bgImg = document.querySelector('.noir-bg-img');
    if (bgImg) {
      anime({
        targets: bgImg,
        scale: [1.07, 1.0],
        duration: 1000,
        easing: 'easeOutExpo'
      });
    }

    // 2. Kinetic TRS letters reveal
    const chars = document.querySelectorAll('.trs-word .ch');
    if (chars.length) {
      anime({
        targets: chars,
        translateY: [28, 0],
        opacity: [0, 1],
        letterSpacing: ['0.12em', '-0.02em'],
        duration: 720,
        delay: anime.stagger(65),
        easing: 'easeOutExpo'
      });
    }

    // 3. Staggered glass panels entrance
    const panels = document.querySelectorAll('.anim-in');
    if (panels.length) {
      anime({
        targets: panels,
        translateY: [18, 0],
        opacity: [0, 1],
        duration: 600,
        delay: anime.stagger(65, { start: 80 }),
        easing: 'easeOutExpo',
        complete: () => {
          panels.forEach((el) => {
            el.style.transform = '';
            el.style.opacity = '';
          });
        }
      });
    }
  }

  // Subtle inertial background drift following cursor
  function bindParallaxDrift() {
    const wrap = document.querySelector('.noir-bg-wrap');
    if (!wrap || !hasAnime()) return;
    let raf = 0;
    window.addEventListener('mousemove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const nx = (e.clientX / window.innerWidth - 0.5) * -14;
        const ny = (e.clientY / window.innerHeight - 0.5) * -12;
        anime({
          targets: wrap,
          translateX: nx,
          translateY: ny,
          duration: 850,
          easing: 'easeOutQuad'
        });
      });
    });
  }

  // Bind sliding indicator on auth tabs
  function bindAuthTabs() {
    const tabLogin = document.getElementById('tab-login');
    const tabReg = document.getElementById('tab-register');
    if (!tabLogin || !tabReg) return;

    requestAnimationFrame(() => moveTabIndicator(tabLogin, true));

    const animateFields = (dir) => {
      if (!hasAnime()) return;
      const form = document.getElementById('auth-form');
      if (!form) return;
      anime.remove(form);
      anime({
        targets: form,
        translateX: [dir * 12, 0],
        opacity: [0.35, 1],
        duration: 280,
        easing: 'easeOutExpo'
      });
    };

    tabLogin.addEventListener('click', () => {
      moveTabIndicator(tabLogin, false);
      animateFields(-1);
    });
    tabReg.addEventListener('click', () => {
      moveTabIndicator(tabReg, false);
      animateFields(1);
    });
    window.addEventListener('resize', () => {
      const active = tabReg.classList.contains('active') ? tabReg : tabLogin;
      moveTabIndicator(active, true);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    runEntrance();
    bindParallaxDrift();
    bindAuthTabs();
  });
})();
