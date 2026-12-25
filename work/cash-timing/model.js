{
  const get = id => document.getElementById(id);
  const money = value => '$' + value.toLocaleString('en-US');
  const share = get('later');

  function updateCash() {
    const percent = share.valueAsNumber;
    let cash = 40000;
    let outstanding = 0;
    for (let month = 1; month <= 3; month++) {
      const billings = (100 + 10 * month) * 120;
      const due = billings * percent / 100;
      // Collect last month's outstanding balance plus this month's immediate receipts.
      cash += outstanding + billings - due - 20000;
      outstanding = due;
      get('paid-' + month).style.width = 100 * cash / (cash + due) + '%';
      get('cash-' + month).textContent = money(cash);
      get('due-' + month).textContent = money(due);
    }
    get('later-value').textContent = percent + '%';
    share.setAttribute('aria-valuetext', percent + '% paid a month later');
    get('in-bank').textContent = money(cash);
    get('still-due').textContent = money(outstanding);
    const timing = percent === 100
      ? 'All $15,600 billed in month three comes in next quarter.'
      : money(outstanding) + ' of the last $15,600 comes in next quarter.';
    get('mix-result').textContent = percent === 0
      ? 'All $43,200 arrives this quarter. That leaves $23,200 in the bank.'
      : timing + ' That leaves ' + money(cash) + ' in the bank.';
  }

  share.addEventListener('input', updateCash);
  updateCash();
  get('mix-control').hidden = false;
}
