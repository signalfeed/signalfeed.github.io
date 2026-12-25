<section class="cash-model" aria-labelledby="cash-title">
  <h2 id="cash-title">Cash at quarter-end</h2>
  <div class="cash-readout">
    <p><strong id="in-bank">$7,600</strong>In the bank</p>
    <p><strong id="still-due">$15,600</strong>Still to collect</p>
  </div>
  <div class="mix-control" id="mix-control" hidden>
    <label for="later">Share paid a month later <b id="later-value">100%</b></label>
    <input id="later" type="range" min="0" max="100" step="1" value="100" aria-describedby="cash-help">
    <p id="cash-help">The rest comes in at billing.</p>
  </div>
  <div class="cash-bars" aria-hidden="true">
    <div class="cash-key"><span>In the bank</span><span>Still to collect</span></div>
    <div><span>Start</span><div class="cash-bar"><i></i></div></div>
    <div><span>Month 1</span><div class="cash-bar" style="--portion:.83"><i id="paid-1" style="width:60.241%"></i></div></div>
    <div><span>Month 2</span><div class="cash-bar" style="--portion:.69"><i id="paid-2" style="width:47.826%"></i></div></div>
    <div><span>Month 3</span><div class="cash-bar" style="--portion:.58"><i id="paid-3" style="width:32.759%"></i></div></div>
  </div>
  <p id="mix-result" role="status" aria-atomic="true">All $15,600 billed in month three comes in next quarter. That leaves $7,600 in the bank.</p>
  <details>
    <summary>See the monthly figures and assumptions</summary>
    <table>
      <caption>End of month · USD</caption>
      <thead><tr><th scope="col">Month</th><th scope="col">Invoiced</th><th scope="col">In the bank</th><th scope="col">Still due</th></tr></thead>
      <tbody>
        <tr><th scope="row">Start</th><td>–</td><td>$40,000</td><td>$0</td></tr>
        <tr><th scope="row">1</th><td>$13,200</td><td id="cash-1">$20,000</td><td id="due-1">$13,200</td></tr>
        <tr><th scope="row">2</th><td>$14,400</td><td id="cash-2">$13,200</td><td id="due-2">$14,400</td></tr>
        <tr><th scope="row">3</th><td>$15,600</td><td id="cash-3">$7,600</td><td id="due-3">$15,600</td></tr>
      </tbody>
    </table>
    <p>The business starts with 100 customers and no unpaid invoices. It adds 10 net customers before each monthly billing, charges $120 per customer and pays out $20,000 a month. All invoices are paid in full within one month.</p>
  </details>
</section>
