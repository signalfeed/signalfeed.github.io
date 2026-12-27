<section class="window-game" aria-labelledby="window-heading">
  <header class="window-counter">
    <div class="window-plate">
      <img src="/work/window-7/double.webp" width="708" height="582" alt="">
    </div>
    <div class="window-header">
      <p>DAY 06 &nbsp; / &nbsp; CLOSING TIME</p>
      <h2 id="window-heading">One more tray?</h2>
      <p>You have 16 buns. Six more cost $9.</p>
    </div>
  </header>
  <div class="window-board">
    <div class="window-input" id="order-controls" hidden>
      <label for="order-count">Tomorrow’s orders <strong id="order-label">20</strong></label>
      <input type="range" id="order-count" min="16" max="24" step="1" value="20">
      <div class="window-choices">
        <button type="button" data-demand="17">Quiet day</button>
        <button type="button" data-demand="19">Break even</button>
        <button type="button" data-demand="24">Rush</button>
        <button type="button" data-demand="20">Reset</button>
      </div>
    </div>
    <noscript>Forecast for tomorrow · 20 orders</noscript>
    <div class="bun-tray" aria-hidden="true"><i class="used"></i><i class="used"></i><i class="used"></i><i class="used"></i><i></i><i></i></div>
    <div class="window-formula">
      <p id="bun-count">4 used · 2 left over</p>
      <p id="tray-basis">Each extra burger brings in $3 after all variable costs except the bun.</p>
    </div>
    <div class="window-ticket" role="status" aria-atomic="true">
      <p class="window-caption">WHAT THE TRAY ADDS</p>
      <div class="window-value"><b id="tray-reason">Buy the tray</b><strong id="tray-sum">+$3</strong></div>
      <p id="tray-equation">4 extra sales × $3 − $9 for the tray</p>
      <p id="tray-impact">The first three sales pay for the tray. The fourth adds $3.</p>
    </div>
  </div>
</section>
