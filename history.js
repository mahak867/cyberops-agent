/* global CyberOpsScoring */
/**
 * history.js -- renders the scan history persisted by background.js
 * (chrome.storage.local key "scanHistory", newest first).
 */

const listEl = document.getElementById('list');
const clearBtn = document.getElementById('clearBtn');

function renderEntry(entry) {
  const score = Number(entry.score) || 0;
  const card = document.createElement('div');
  card.className = 'entry';

  const row = document.createElement('div');
  row.className = 'row';
  const url = document.createElement('div');
  url.className = 'url';
  url.textContent = entry.url;
  const scoreEl = document.createElement('div');
  scoreEl.className = 'score ' + CyberOpsScoring.severity(score);
  scoreEl.textContent = score;
  row.appendChild(url);
  row.appendChild(scoreEl);

  const time = document.createElement('div');
  time.className = 'time';
  time.textContent = new Date(entry.timestamp).toLocaleString();

  card.appendChild(row);
  card.appendChild(time);

  if (Array.isArray(entry.threats) && entry.threats.length > 0) {
    const ul = document.createElement('ul');
    entry.threats.forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    });
    card.appendChild(ul);
  }
  return card;
}

function render(history) {
  listEl.textContent = '';
  clearBtn.disabled = history.length === 0;
  if (history.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No scans recorded yet. Run a Deep Scan from the extension popup.';
    listEl.appendChild(empty);
    return;
  }
  history.forEach((entry) => listEl.appendChild(renderEntry(entry)));
}

function load() {
  chrome.storage.local.get({ scanHistory: [] }, (data) => render(data.scanHistory));
}

clearBtn.addEventListener('click', () => {
  chrome.storage.local.set({ scanHistory: [] }, load);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.scanHistory) render(changes.scanHistory.newValue || []);
});

load();
