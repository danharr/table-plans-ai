// Simple frontend logic
function $(id) { return document.getElementById(id); }

let names = [];
let likes = []; // pairs [a,b]
let dislikes = []; // pairs [a,b]

function refreshPeopleSelectors() {
  const a = $('personA');
  const b = $('personB');
  a.innerHTML = '';
  b.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.text = '-- choose --';
  a.appendChild(placeholder.cloneNode(true));
  b.appendChild(placeholder.cloneNode(true));
  for (const nm of names) {
    const opt = document.createElement('option');
    opt.value = nm;
    opt.text = nm;
    a.appendChild(opt.cloneNode(true));
    b.appendChild(opt.cloneNode(true));
  }
  $('namesCount').textContent = `${names.length} guests`;
  updateRelationshipsUI();
}

function updateRelationshipsUI() {
  $('likesList').textContent = likes.length ? likes.map(p => `${p[0]}+${p[1]}`).join(', ') : 'none';
  $('dislikesList').textContent = dislikes.length ? dislikes.map(p => `${p[0]}-${p[1]}`).join(', ') : 'none';
}

$('parseNames').addEventListener('click', () => {
  const raw = $('namesInput').value;
  const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  // Remove duplicates, preserve order
  const seen = new Set();
  names = [];
  for (const l of lines) {
    if (!seen.has(l)) {
      names.push(l);
      seen.add(l);
    }
  }
  likes = [];
  dislikes = [];
  refreshPeopleSelectors();
});

$('loadExample').addEventListener('click', () => {
  // Load 10 couples example
  const example = [];
  for (let i = 1; i <= 10; i++) {
    example.push(`Alice${i}`);
    example.push(`Bob${i}`);
  }
  $('namesInput').value = example.join('\n');
  $('parseNames').click();
  // auto add couples as likes
  likes = [];
  for (let i = 1; i <= 10; i++) likes.push([`Alice${i}`, `Bob${i}`]);
  updateRelationshipsUI();
});

$('addLike').addEventListener('click', () => {
  const a = $('personA').value;
  const b = $('personB').value;
  if (!a || !b) return alert('Choose two people');
  if (a === b) return alert('Choose two different people');
  likes.push([a, b]);
  updateRelationshipsUI();
});

$('addDislike').addEventListener('click', () => {
  const a = $('personA').value;
  const b = $('personB').value;
  if (!a || !b) return alert('Choose two people');
  if (a === b) return alert('Choose two different people');
  dislikes.push([a, b]);
  updateRelationshipsUI();
});

$('generate').addEventListener('click', async () => {
  if (!names.length) return alert('Add some guest names first');
  const payload = {
    names,
    likes,
    dislikes
  };
  const tc = parseInt($('tableCount').value || '', 10);
  const ts = parseInt($('tableSize').value || '', 10);
  if (!isNaN(tc) && tc > 0) payload.tableCount = tc;
  if (!isNaN(ts) && ts > 0) payload.tableSize = ts;

  $('resultArea').textContent = 'Generating...';
  try {
    const res = await fetch('/api/arrange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    renderResult(data);
  } catch (err) {
    $('resultArea').textContent = 'Error: ' + err;
  }
});

function renderResult(data) {
  const area = $('resultArea');
  area.innerHTML = '';
  if (!data) {
    area.textContent = 'No data';
    return;
  }
  const hint = document.createElement('div');
  hint.textContent = data.message || '';
  area.appendChild(hint);

  if (data.tables && data.tables.length) {
    const wrap = document.createElement('div');
    wrap.className = 'tablesWrap';
    data.tables.forEach((t, i) => {
      const card = document.createElement('div');
      card.className = 'tableCard';
      const h = document.createElement('h3');
      h.textContent = `Table ${i + 1} — ${t.names.length}/${t.capacity}`;
      card.appendChild(h);
      const ul = document.createElement('ul');
      for (const nm of t.names) {
        const li = document.createElement('li');
        li.textContent = nm;
        ul.appendChild(li);
      }
      card.appendChild(ul);
      wrap.appendChild(card);
    });
    area.appendChild(wrap);
  }

  if (data.unplacedGroups && data.unplacedGroups.length) {
    const up = document.createElement('div');
    up.className = 'unplaced';
    up.textContent = `Unplaced groups: ${data.unplacedGroups.map(g => '[' + g.join(', ') + ']').join('; ')}`;
    area.appendChild(up);
  }
}