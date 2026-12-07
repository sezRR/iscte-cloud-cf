// Mission 3c: the "Ask my droid" box on the ID card page.
// Sends the question to this Worker's own POST /api/chat (same contract the Hub uses)
// and prints the answer in a small terminal log. The section stays hidden without JavaScript.
(() => {
  const section = document.querySelector('.ask');
  if (!section) return;

  const form = section.querySelector('.ask-form');
  const input = form.querySelector('input');
  const button = form.querySelector('button');
  const log = section.querySelector('.ask-log');
  const droidName = section.dataset.droid || 'droid';
  const MAX_ENTRIES = 5;
  // The droid answers within 8 s; give the network a little extra before giving up.
  const TIMEOUT_MS = 10000;

  section.hidden = false;

  // Adds "you › question" and a pending answer line; returns the answer element.
  function addEntry(question) {
    const entry = document.createElement('div');
    entry.className = 'ask-entry';

    const q = document.createElement('p');
    q.className = 'ask-q';
    q.textContent = question;

    const a = document.createElement('p');
    a.className = 'ask-a is-pending';
    a.dataset.who = droidName;
    a.textContent = 'Transmitting';

    entry.append(q, a);
    log.append(entry);
    while (log.children.length > MAX_ENTRIES) log.firstElementChild.remove();
    return a;
  }

  async function ask(question) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ round: 'page', question }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (typeof data?.answer !== 'string' || !data.answer.trim()) throw new Error('Empty answer');
    return data.answer;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || button.disabled) return;

    button.disabled = true;
    input.value = '';
    log.setAttribute('aria-busy', 'true');
    const answer = addEntry(question);

    try {
      answer.textContent = await ask(question);
    } catch (err) {
      console.log('Ask my droid failed:', err.message);
      answer.textContent = 'No signal from the droid. Try again in a moment.';
      answer.classList.add('is-error');
    } finally {
      answer.classList.remove('is-pending');
      log.removeAttribute('aria-busy');
      button.disabled = false;
      input.focus();
    }
  });
})();
