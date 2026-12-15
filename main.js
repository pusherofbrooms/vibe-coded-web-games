const games = [...document.querySelectorAll('.menu a')];
const categories = document.querySelectorAll('[data-filter]');
const search = document.querySelector('input[type=search]');
const random = document.getElementById('random');
const empty = document.getElementById('empty');
let category = 'all';
let visible = games;

function filter() {
  const query = search.value.trim().toLowerCase();
  for (const button of categories) {
    button.setAttribute('aria-pressed', button.dataset.filter === category);
  }
  visible = games.filter(game => {
    const matches = category === 'all' || game.dataset.category === category;
    game.hidden = !matches || !game.textContent.toLowerCase().includes(query);
    return !game.hidden;
  });
  random.disabled = !visible.length;
  empty.hidden = visible.length > 0;
  document.getElementById('count').textContent = `${visible.length} game${visible.length === 1 ? '' : 's'}`;
}

for (const button of categories) {
  button.onclick = () => {
    category = button.dataset.filter;
    filter();
  };
}
search.oninput = filter;
empty.querySelector('button').onclick = () => {
  search.value = '';
  category = 'all';
  filter();
  search.focus();
};
random.onclick = () => visible[Math.floor(Math.random() * visible.length)].click();
random.hidden = false;
document.querySelector('.filters').hidden = false;
filter();
