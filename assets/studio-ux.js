/* Navigation and input refinements. Loaded after the application script. */
(() => {
  'use strict';

  const menu = document.getElementById('mobileMenu');
  const toggle = document.getElementById('mobileMenuToggle');
  const backdrop = document.getElementById('mobileMenuBackdrop');
  let pageLock = null;
  const bodyStyleKeys = ['position', 'top', 'left', 'right', 'width'];

  function menuButtons() {
    return [...menu.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')]
      .filter(element => element.getClientRects().length && !element.closest('[inert]'));
  }

  function releasePage() {
    if (!pageLock) return;
    const saved = pageLock;
    pageLock = null;
    for (const [element, wasInert] of saved.background) element.inert = wasInert;
    for (const [key, value, priority] of saved.styles) {
      if (value) document.body.style.setProperty(key, value, priority);
      else document.body.style.removeProperty(key);
    }
    document.documentElement.classList.remove('studio-menu-open');
    menu.removeAttribute('role');
    menu.removeAttribute('aria-modal');
    window.scrollTo({left: saved.x, top: saved.y, behavior: 'instant'});
  }

  function syncMenu() {
    if (menu.hidden || !matchMedia('(max-width: 800px)').matches) {
      releasePage();
      return;
    }
    if (pageLock) return;
    const background = [...document.body.children]
      .filter(element => element !== menu && element !== backdrop &&
        !['SCRIPT', 'STYLE', 'LINK'].includes(element.tagName))
      .map(element => [element, element.inert]);
    pageLock = {
      x: window.scrollX,
      y: window.scrollY,
      background,
      styles: bodyStyleKeys.map(key => [key, document.body.style.getPropertyValue(key),
        document.body.style.getPropertyPriority(key)])
    };
    document.documentElement.classList.add('studio-menu-open');
    document.body.style.position = 'fixed';
    document.body.style.top = -pageLock.y + 'px';
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    for (const [element] of background) element.inert = true;
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    if (!menu.contains(document.activeElement)) menuButtons()[0]?.focus();
  }

  if (menu && toggle && backdrop) {
    const originalCloseMenu = closeMobileMenu;
    closeMobileMenu = function(focusBack = false) {
      const wasOpen = !menu.hidden;
      originalCloseMenu(false);
      releasePage();
      if (focusBack && wasOpen && toggle.getClientRects().length) {
        toggle.focus({preventScroll: true});
      }
    };
    backdrop.setAttribute('aria-hidden', 'true');
    toggle.addEventListener('click', syncMenu);
    new MutationObserver(syncMenu).observe(menu, {attributes: true, attributeFilter: ['hidden']});
    document.addEventListener('keydown', event => {
      if (menu.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeMobileMenu(true);
      } else if (event.key === 'Tab') {
        const buttons = menuButtons();
        if (!buttons.length) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const index = buttons.indexOf(document.activeElement);
        const next = index < 0 ? (event.shiftKey ? buttons.length - 1 : 0) :
          (index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
      }
    }, true);
    document.addEventListener('focusin', event => {
      if (pageLock && !menu.hidden && !menu.contains(event.target)) menuButtons()[0]?.focus();
    });
    menu.querySelectorAll('[data-mobile-view]').forEach(button => {
      button.onclick = () => {
        const view = button.dataset.mobileView;
        // Release the background before a possible unsaved-changes dialog opens.
        closeMobileMenu(false);
        switchView(view);
        if (!document.querySelector('dialog[open]')) toggle.focus({preventScroll: true});
        if (activeView === view) window.scrollTo({top: 0, behavior: 'instant'});
      };
    });
  }

  // IME composition can last longer than the existing search debounce.
  // Keep incomplete Korean syllables from issuing queries or replacing results.
  const lookupInput = document.getElementById('lookupName');
  if (lookupInput && typeof searchPersonalCards === 'function') {
    const originalSearch = searchPersonalCards;
    searchPersonalCards = async function() {
      if (lookupComposing) return;
      return originalSearch();
    };
  }
  const orderInput = document.getElementById('orderName');
  if (orderInput && typeof searchOrderPeople === 'function') {
    let composing = false;
    orderInput.addEventListener('compositionstart', () => {
      composing = true;
      clearTimeout(orderTimer);
      orderGeneration++;
    }, true);
    orderInput.addEventListener('compositionend', () => { composing = false; }, true);
    const originalSearch = searchOrderPeople;
    searchOrderPeople = async function() {
      if (composing) return;
      return originalSearch();
    };
  }

  // This form edits the preview; Enter must not submit or navigate away.
  document.getElementById('form')?.addEventListener('submit', event => event.preventDefault());
})();
