// The estimator and editable quote request must always calculate the same amount.
// The URL may specify a target runtime, never a price or private footage.
(() => {
  function duration(minutes) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours && (hours + (hours === 1 ? ' hour' : ' hours')),
      rest && (rest + (rest === 1 ? ' minute' : ' minutes'))].filter(Boolean).join(' ');
  }

  window.sfVideoEstimate = value => {
    if (!/^[1-9][0-9]*$/.test(String(value))) return null;
    const minutes = Number(value);
    const price = 45 + 5 * Math.max(0, minutes - 6);
    if (!Number.isSafeInteger(minutes) || !Number.isSafeInteger(price)) return null;
    return {
      minutes,
      runtime: duration(minutes),
      footage: duration(Math.max(30, 2 * minutes)),
      amount: '$' + price.toLocaleString('en-US')
    };
  };
})();
