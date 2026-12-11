const storageKey = 'nightline-campaign-v1';
const practice = new URLSearchParams(location.search).get('practice') === '1';
// Unlocking is sequential, so a single count also records all completed levels.
let progress = { version: 1, completed: 0, speed: 1 };
const frontier = () => Math.min(progress.completed + 1, seeds.length);

function decode(text) {
  const { version, completed, speed } = JSON.parse(text);
  if (version !== 1 || !Number.isInteger(completed) || completed < 0 ||
      completed > seeds.length || ![1, 3].includes(speed)) throw Error('Invalid backup');
  return { version, completed, speed };
}
function save() {
  if (practice) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
    $('notice').textContent = '';
  } catch {
    $('notice').textContent = 'Cannot save in this browser. Export progress before leaving.';
  }
}
if (practice) {
  $('notice').textContent = 'Practice · Progress not saved';
  document.querySelector('.backup').hidden = true;
} else {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) progress = decode(saved);
  } catch {
    $('notice').textContent = 'Could not load progress. You can import a backup below.';
  }
}

function show(screen, chapter) {
  for (const id of ['home', 'select', 'game']) $(id).hidden = id !== screen;
  document.documentElement.style.setProperty('--mint', chapter.accent);
  window.scrollTo(0, 0);
}
function home() {
  const n = frontier();
  const chapter = Puzzle.chapterFor(n);
  show('home', chapter);
  const finished = progress.completed === seeds.length;
  $('number').textContent = finished ? 'Complete' : `Level ${n} / ${seeds.length}`;
  $('destination').textContent = finished ? 'All routes cleared!' : chapter.name;
  $('description').textContent = finished ? 'Revisit any chapter to replay a favorite route.' : chapter.tip;
  $('play').textContent = finished ? 'Replay level 200' : progress.completed ? `Continue · Level ${n}` : 'Play · Level 1';
  $('play').onclick = () => start(n);
  $('progress').value = progress.completed;
  $('total').textContent = `${progress.completed} / ${seeds.length} complete`;
}
function option(label, action, locked, done) {
  const button = document.createElement('button');
  button.innerHTML = label;
  button.disabled = locked && !practice;
  button.onclick = action;
  if (done) button.className = 'done';
  $('options').append(button);
  return button;
}
function select(chapter) {
  show('select', chapter || Puzzle.chapterFor(frontier()));
  $('back').textContent = chapter ? '‹ Chapters' : '‹ Home';
  $('back').onclick = chapter ? () => select() : home;
  $('title').textContent = chapter?.name || 'Select chapter';
  $('tip').textContent = chapter?.tip || (practice ? 'Choose a chapter to test.' : 'Clear each chapter to unlock the next.');
  $('options').replaceChildren();
  $('options').className = chapter ? 'levels' : 'chapters';
  if (chapter) {
    for (let n = chapter.start; n <= chapter.end; n++) {
      const done = n <= progress.completed;
      const button = option(`${n}${done ? ' ✓' : ''}`, () => start(n), n > frontier(), done);
      button.setAttribute('aria-label', `Level ${n}${done ? ', completed' : ''}`);
      if (n === frontier() && !done) button.className = 'primary';
    }
  } else {
    for (const c of Puzzle.chapters) {
      const size = c.end - c.start + 1;
      const count = Math.max(0, Math.min(size, progress.completed - c.start + 1));
      const locked = c.start > frontier() && !practice;
      const badge = locked ? 'Locked' : count === size ? '✓' : `${count}/${size}`;
      const button = option(`<span>${c.name}<small>Levels ${c.start}–${c.end}</small></span><b>${badge}</b>`,
        () => select(c), locked, count === size);
      button.style.setProperty('--line', c.accent);
    }
  }
  $('back').focus();
}
function start(n) {
  if (n > frontier() && !practice) return;
  level = n;
  show('game', Puzzle.chapterFor(n));
  updateSpeed();
  restart();
}
function completeLevel() {
  if (level === frontier() && !practice) {
    progress.completed = level;
    save();
  }
  if (level === seeds.length) return 'All aboard! Final level cleared.';
  if (level === Puzzle.chapterFor(level).end) return `Chapter complete! Next: ${Puzzle.chapterFor(level + 1).name}.`;
  return 'All aboard! Level cleared.';
}
function updateSpeed() {
  $('speed').textContent = `${progress.speed}×`;
  $('speed').setAttribute('aria-pressed', progress.speed === 3);
}
$('speed').onclick = () => {
  progress.speed = progress.speed === 1 ? 3 : 1;
  updateSpeed();
  save();
};
$('choose').onclick = () => select();
$('levels').onclick = () => select(Puzzle.chapterFor(level));
$('next').onclick = () => level === seeds.length ? home() : start(level + 1);
$('export').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(progress)], { type: 'application/json' }));
  link.download = 'nightline-progress.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  try {
    if (file.size > 4096) throw Error('Invalid size');
    const backup = decode(await file.text());
    if (!confirm(`Replace your ${progress.completed} completed levels with this backup (${backup.completed} completed)?`)) return;
    progress = backup;
    save();
    home();
  } catch {
    $('notice').textContent = 'Invalid Nightline backup. Progress unchanged.';
  }
};
$('express').innerHTML = busArt({ color: 0 }, true);
home();
