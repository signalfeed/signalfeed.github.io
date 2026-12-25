<section class="day-model" aria-labelledby="days-title">
  <h2 id="days-title">What would you pay?</h2>
  <div id="day-control" hidden>
    <div class="day-hours">
      <label for="hours">Hours of work</label>
      <div class="day-step">
        <button type="button" id="hour-less" aria-label="Subtract one hour">−</button>
        <b id="hour-number">120</b>
        <button type="button" id="hour-more" aria-label="Add one hour">+</button>
      </div>
    </div>
    <input id="hours" type="range" min="1" max="240" step="1" value="120">
    <fieldset class="day-choice">
      <legend>How do they bill?</legend>
      <label><input id="full" type="radio" name="rule" checked>Whole days</label>
      <label><input id="partial" type="radio" name="rule">By the hour</label>
    </fieldset>
  </div>
  <div class="day-rows">
    <div class="day-row">
      <div><strong>£1,080 <small>/ 7.5 hours</small></strong><b id="cost-a">£17,280</b></div>
      <p id="units-a">16 days × £1,080</p>
    </div>
    <div class="day-row">
      <div><strong>£1,150 <small>/ 8 hours</small></strong><b id="cost-b">£17,250</b></div>
      <p id="units-b">15 days × £1,150</p>
    </div>
  </div>
  <p id="day-result" role="status" aria-atomic="true">For 120 hours billed in whole days, the £1,150 rate saves £30.</p>
  <details>
    <summary>How the comparison works</summary>
    <p>For whole days, divide the hours of work by the length of a day and round up once for each supplier. Multiply by the daily rate. For hourly billing, use £144 per hour for the shorter day and £143.75 for the longer one.</p>
    <p>Both rate cards cover strategy and architecture at SFIA level 5. This example assumes the same hours of work and excludes expenses and tax. Check actual terms and what each supplier will deliver before choosing.</p>
  </details>
</section>
