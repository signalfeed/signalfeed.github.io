(() => {
  const panel = document.querySelector('.sixth-editor .sx-panel');
  const count = panel.querySelector('#sx-count');
  const keepTeam = panel.querySelector('#sx-team');
  const options = panel.querySelector('.sx-options');

  function bill(seats) {
    const team = keepTeam.checked || seats > 5;
    const plan = team ? 'Team' : 'Pro';
    const rate = team ? 25 : 15;
    const total = seats * rate;
    return { total, label: `${plan} · ${seats} × $${rate} = $${total}` };
  }

  function show() {
    const seats = Number(count.value);
    const member = panel.querySelector('[name="sx-role"]:checked').value === 'member';
    const now = bill(seats);
    const next = bill(seats + Number(member));
    const delta = next.total - now.total;
    let explanation = 'Send a Share link with comments enabled. No additional paid seat is needed.';
    if (member) {
      explanation = delta === 75
        ? 'The original five cost $50 more on Team. The sixth seat adds $25.'
        : `The new seat adds $${delta}. The price of the existing seats stays the same.`;
    }
    panel.querySelector('#sx-now').textContent = now.label;
    panel.querySelector('#sx-next').textContent = next.label;
    panel.querySelector('#sx-difference').textContent = delta ? `$${delta} more a month` : '$0 extra a month';
    panel.querySelector('#sx-why').textContent = explanation;
  }

  options.addEventListener('change', show);
  window.addEventListener('pageshow', show);
  show();
  options.hidden = false;
})();
