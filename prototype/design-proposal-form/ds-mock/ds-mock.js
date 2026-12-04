// PROTOTYPE: shared by every mock; agents write no script. A mock declares its states in
// <meta name="mock-states" content="a b c">; an element with data-when="a c" is shown only in
// those states. The state comes from the URL hash (#a). ?render hides the state bar.
(function () {
  const states = (document.querySelector('meta[name="mock-states"]')?.content || '').split(/\s+/).filter(Boolean);
  if (new URLSearchParams(location.search).has('render')) document.documentElement.classList.add('mock-render');
  const bar = document.createElement('nav');
  bar.className = 'mock-bar';
  document.body.appendChild(bar);
  function apply() {
    const s = location.hash.slice(1) || states[0];
    document.querySelectorAll('[data-when]').forEach(el =>
      el.classList.toggle('mock-on', el.dataset.when.split(/\s+/).includes(s)));
    bar.innerHTML = 'MOCK state: ' + states.map(x => `<a href="#${x}" class="${x === s ? 'on' : ''}">${x}</a>`).join('');
  }
  addEventListener('hashchange', apply);
  apply();
})();
