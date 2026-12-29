(function () {
  var F = JSON.parse(document.getElementById('funnel').textContent);
  var main = document.querySelector('main'), answers = {}, history = [], current = 0, timers = [];

  function fill(s) {
    return s.replace(/@(\w+)/g, function (m, k) { return k in answers ? answers[k].join(', ') : m; });
  }
  // cada grupo externo é "OU", cada regra dentro dele é "E"
  function visible(rules) {
    return rules.some(function (group) {
      return group.every(function (r) {
        return (answers[r.variable.slice(1)] || []).join(', ').indexOf(r.value) !== -1;
      });
    });
  }
  function runScripts(box, code) {
    box.innerHTML = code;
    box.querySelectorAll('script').forEach(function (old) {
      var s = document.createElement('script');
      s.textContent = old.textContent;
      old.replaceWith(s);
    });
  }
  function track(code) { try { new Function(code)(); } catch (e) { console.error(e); } }
  function withQuery(url) {
    var u = new URL(url);
    new URLSearchParams(location.search).forEach(function (v, k) { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
    return u.toString();
  }
  function next() { history.push(current); show(current + 1); }
  function back() {
    var i = history.pop();
    // a tela de carregamento avança sozinha: volta para a anterior a ela
    while (i !== undefined && F.steps[i].layers.some(function (l) { return l.type === 'loading'; })) i = history.pop();
    if (i !== undefined) show(i);
  }
  function setEnabled(layer, on) {
    var b = layer.querySelector('.group\\/button');
    b.classList.toggle('opacity-75', !on);
    b.classList.toggle('active:scale-[.99]', on);
    b.querySelectorAll('.cursor-pointer,.cursor-not-allowed').forEach(function (e) {
      e.classList.toggle('cursor-pointer', on);
      e.classList.toggle('cursor-not-allowed', !on);
    });
    layer.dataset.disabled = on ? '' : '1';
  }
  function mark(item, on) {
    item.classList.toggle('active', on);
    item.classList.toggle('scale-[--scale-active]', on);
    item.classList.toggle('hover:scale-[--scale-hover]', !on);
  }

  function show(i) {
    timers.forEach(clearInterval); timers = [];
    current = i;
    var step = F.steps[i];
    var node = document.getElementById('step-' + i).content.firstElementChild.cloneNode(true);
    var wrap = document.createElement('div');
    wrap.className = 'ease opacity-100';
    if (step.bg) wrap.innerHTML = '<div class="top-0 left-0 overflow-hidden fixed w-screen h-screen" style="background-color:' + step.bg + '"></div>';
    node.classList.add('relative');
    wrap.appendChild(node);
    main.replaceChildren(wrap);
    window.scrollTo({ top: 0, behavior: 'instant' });

    var backBtn = node.querySelector('button .lucide-arrow-left');
    if (backBtn) backBtn.closest('button').onclick = back;

    step.layers.forEach(function (l) {
      var el = node.querySelector('[id="layer_' + l.name + '"]');
      if (el.dataset.if && !visible(JSON.parse(el.dataset.if))) { el.remove(); return; }
      if (l.type === 'text' || l.type === 'checklist') {
        var c = el.querySelector('.content.text') || el;
        if (c.innerHTML.indexOf('@') !== -1) c.innerHTML = fill(c.innerHTML);
      }
      if (l.type === 'script') runScripts(el.querySelector('.relative'), l.script);
      if (l.type === 'options') options(node, el, l);
      if (l.type === 'button') el.querySelector('.group\\/button').addEventListener('click', function () {
        if (el.dataset.disabled) return;
        if (l.script) track(l.script);
        if (l.action === 'redirect') location.href = withQuery(l.url); else next();
      });
      if (l.type === 'faq') faq(el);
      if (l.type === 'loading') loading(el, l);
    });
  }

  function options(node, el, l) {
    var items = [].slice.call(el.querySelectorAll('.group\\/item'));
    var submit = function () { return node.querySelector('[data-type="button"]'); };
    var chosen = answers[l.name] || [];
    items.forEach(function (item, n) {
      mark(item, chosen.indexOf(l.values[n]) !== -1);
      item.querySelector('button').onclick = function () {
        if (l.multiple) {
          mark(item, !item.classList.contains('active'));
          answers[l.name] = l.values.filter(function (_, k) { return items[k].classList.contains('active'); });
          setEnabled(submit(), answers[l.name].length > 0);
        } else {
          items.forEach(function (x) { mark(x, x === item); });
          answers[l.name] = [l.values[n]];
          var from = current;
          setTimeout(function () { if (current === from) next(); }, 250);
        }
      };
    });
    // o botão vem depois das opções no DOM, mas já está montado
    if (l.multiple) setEnabled(submit(), chosen.length > 0);
  }

  function faq(el) {
    el.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var body = b.nextElementSibling, open = !body.classList.contains('grid-rows-[1fr]');
        body.classList.toggle('grid-rows-[1fr]', open);
        body.classList.toggle('grid-rows-[0fr]', !open);
        var icon = b.lastElementChild;
        icon.classList.toggle('rotate-180', open);
        icon.classList.toggle('opacity-50', !open);
      };
    });
  }

  function loading(el, l) {
    var bar = el.querySelector('.progress'), pct = bar.closest('.relative.py-1').querySelector('.justify-end');
    var start = Date.now();
    function tick() {
      var p = Math.min(100, Math.round((Date.now() - start) / (l.seconds * 10)));
      bar.style.width = p + '%'; pct.textContent = p + '%';
      if (p === 100) next();
    }
    tick(); timers.push(setInterval(tick, 50));
  }

  show(0);
})();
