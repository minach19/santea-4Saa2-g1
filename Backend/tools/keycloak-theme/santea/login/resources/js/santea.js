(function () {
  var doc = document;

  function onReady(fn) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function el(tag, attrs, children) {
    var node = doc.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'text') node.textContent = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    (children || []).forEach(function (child) { node.appendChild(child); });
    return node;
  }

  function initTheme() {
    var toggle = doc.getElementById('theme-toggle');
    if (!toggle) return;
    function sync() {
      var dark = doc.documentElement.getAttribute('data-theme') === 'dark';
      toggle.setAttribute('aria-label', dark ? toggle.dataset.labelLight : toggle.dataset.labelDark);
    }
    toggle.addEventListener('click', function () {
      var next = doc.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      doc.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('santea-theme', next); } catch (e) {}
      sync();
    });
    sync();
  }

  function initPasswordToggles() {
    doc.querySelectorAll('[data-password-toggle]').forEach(function (button) {
      var text = el('span', { 'class': 'toggle-text', 'aria-hidden': 'true', text: 'Afficher' });
      button.appendChild(text);
      new MutationObserver(function () {
        text.textContent = button.getAttribute('aria-label') === button.dataset.labelShow ? 'Afficher' : 'Masquer';
      }).observe(button, { attributes: true, attributeFilter: ['aria-label'] });
    });
  }

  function initSubmitState() {
    doc.querySelectorAll('form').forEach(function (form) {
      form.addEventListener('submit', function (event) {
        if (event.defaultPrevented) return;
        var submit = form.querySelector('[type="submit"]');
        if (!submit) return;
        submit.setAttribute('aria-busy', 'true');
        submit.classList.add('is-loading');
        setTimeout(function () { submit.disabled = true; }, 0);
      });
    });
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      doc.querySelectorAll('[type="submit"]').forEach(function (button) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.classList.remove('is-loading');
      });
    });
  }

  function initOptionalLabels() {
    doc.querySelectorAll('.pf-v5-c-form__label-text').forEach(function (label) {
      var match = label.textContent.trim().match(/^(.*?)\s*(\(facultatif\))$/);
      if (!match) return;
      label.textContent = match[1] + ' ';
      label.appendChild(el('span', { 'class': 'optional', text: match[2] }));
    });
  }

  function initRegister() {
    var form = doc.getElementById('kc-register-form');
    if (!form) return;

    var rules = [
      { key: 'length', label: 'Au moins 8 caractères', test: function (v) { return v.length >= 8; } },
      { key: 'upper', label: 'Une majuscule', test: function (v) { return /[A-ZÀ-ÖØ-Þ]/.test(v); } },
      { key: 'lower', label: 'Une minuscule', test: function (v) { return /[a-zß-öø-ÿ]/.test(v); } },
      { key: 'digit', label: 'Un chiffre', test: function (v) { return /[0-9]/.test(v); } }
    ];
    var messages = {
      required: 'Ce champ est obligatoire.',
      email: 'Adresse e-mail invalide.',
      phone: 'Numéro invalide. Exemple : +216 20 000 000',
      date: 'Date invalide.',
      mismatch: 'Les mots de passe ne correspondent pas',
      weak: 'Le mot de passe ne respecte pas toutes les règles.'
    };

    var password = form.querySelector('#password');
    var confirm = form.querySelector('#password-confirm');
    var phone = form.querySelector('#telephone');
    var birth = form.querySelector('#dateNaissance');

    if (phone) phone.setAttribute('inputmode', 'tel');
    if (birth) {
      birth.setAttribute('lang', 'fr');
      birth.setAttribute('max', new Date().toISOString().slice(0, 10));
    }

    function messageNode(input) {
      var group = input.closest('.pf-v5-c-form__group');
      var node = group.querySelector('.santea-msg');
      if (node) return node;
      node = el('p', { 'class': 'santea-msg', id: 'msg-' + input.id, 'aria-live': 'polite' });
      var container = group.querySelector('[id^="input-error-container"]');
      group.insertBefore(node, container || null);
      return node;
    }

    function setError(input, message) {
      var node = messageNode(input);
      var wrap = input.closest('.pf-v5-c-form-control') || input.closest('.pf-v5-c-input-group') || input;
      node.textContent = message || '';
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', node.id);
        wrap.classList.add('has-error');
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
        wrap.classList.remove('has-error');
      }
      return !message;
    }

    function check(input) {
      var value = input.value.trim();
      var id = input.id;
      if (id === 'firstName' || id === 'lastName') return setError(input, value ? '' : messages.required);
      if (id === 'email') {
        if (!value) return setError(input, messages.required);
        return setError(input, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : messages.email);
      }
      if (id === 'telephone') return setError(input, !value || /^\+?[0-9 ]{8,15}$/.test(value) ? '' : messages.phone);
      if (id === 'dateNaissance') {
        if (!value) return setError(input, '');
        var ok = !isNaN(Date.parse(value)) && value <= new Date().toISOString().slice(0, 10);
        return setError(input, ok ? '' : messages.date);
      }
      if (id === 'password') {
        if (!input.value) return setError(input, messages.required);
        var allOk = rules.every(function (rule) { return rule.test(input.value); });
        return setError(input, allOk ? '' : messages.weak);
      }
      if (id === 'password-confirm') {
        if (!input.value) return setError(input, messages.required);
        return setError(input, input.value === password.value ? '' : messages.mismatch);
      }
      return true;
    }

    var fields = ['lastName', 'firstName', 'email', 'telephone', 'dateNaissance', 'password', 'password-confirm']
      .map(function (id) { return form.querySelector('#' + id); })
      .filter(Boolean);

    if (password) {
      var segments = el('div', { 'class': 'strength', role: 'img', 'aria-label': 'Robustesse du mot de passe : 0 sur 4' },
        [1, 2, 3, 4].map(function () { return el('span', { 'class': 'seg' }); }));
      var list = el('ul', { 'class': 'rules', 'aria-label': 'Règles du mot de passe' });
      rules.forEach(function (rule) {
        var status = el('span', { 'class': 'sr-only', text: ' (non respectée)' });
        var item = el('li', { 'data-rule': rule.key }, [
          el('span', { 'class': 'dot', 'aria-hidden': 'true' }),
          el('span', { text: rule.label }),
          status
        ]);
        list.appendChild(item);
      });
      var anchor = password.closest('.pf-v5-c-input-group');
      anchor.parentNode.insertBefore(list, anchor.nextSibling);
      anchor.parentNode.insertBefore(segments, list);

      var update = function () {
        var score = 0;
        rules.forEach(function (rule, index) {
          var met = rule.test(password.value);
          if (met) score += 1;
          var item = list.children[index];
          item.classList.toggle('met', met);
          item.lastChild.textContent = met ? ' (respectée)' : ' (non respectée)';
        });
        Array.prototype.forEach.call(segments.children, function (seg, index) {
          seg.classList.toggle('on', index < score);
        });
        segments.setAttribute('data-score', String(score));
        segments.setAttribute('aria-label', 'Robustesse du mot de passe : ' + score + ' sur 4');
      };
      password.addEventListener('input', function () {
        update();
        if (password.getAttribute('aria-invalid')) check(password);
        if (confirm && confirm.value) check(confirm);
      });
      update();
    }

    if (confirm) {
      confirm.addEventListener('input', function () { if (confirm.value) check(confirm); });
    }

    fields.forEach(function (input) {
      input.addEventListener('blur', function () { check(input); });
      if (input.type === 'date') input.addEventListener('change', function () { check(input); });
    });

    form.addEventListener('submit', function (event) {
      var firstInvalid = null;
      fields.forEach(function (input) {
        if (!check(input) && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        event.preventDefault();
        firstInvalid.focus();
      }
    });
  }

  onReady(function () {
    initTheme();
    initPasswordToggles();
    initOptionalLabels();
    initRegister();
    initSubmitState();
  });
})();
