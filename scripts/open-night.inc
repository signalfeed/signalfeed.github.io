<section class="night-model" aria-labelledby="stay-title">
  <img width="1672" height="941" src="/work/media/open-night.webp" alt="A brass key tagged “Wed · Open” in front of a lakeside cabin at dusk.">
  <div class="night-body">
    <h2 id="stay-title">What the host keeps</h2>
    <div class="clean-control" id="clean-control" hidden>
      <label for="cleaning">Extra cleaning for a new guest <strong id="clean-value">€54</strong></label>
      <input type="range" id="cleaning" min="0" max="80" step="1" value="54" aria-valuetext="54 euros" aria-describedby="cost-rule">
      <div class="night-presets">
        <button type="button" data-clean="0">No extra cost</button>
        <button type="button" data-clean="34">Break-even</button>
        <button type="button" data-clean="54">Reset</button>
      </div>
    </div>
    <div class="stay-option">
      <p>New guest · €110 <b id="new-stay">€30.50</b></p>
      <div class="night-track" aria-hidden="true"><div id="new-bar"></div></div>
    </div>
    <div class="stay-option">
      <p>Extra night · €70 <b>€50.50</b></p>
      <div class="night-track" aria-hidden="true"><div class="stay-bar"></div></div>
    </div>
    <p class="night-result" role="status" aria-atomic="true" id="stay-result">With €54 in extra cleaning, extending the stay leaves €20 more.</p>
    <details>
      <summary>Check the numbers</summary>
      <p id="new-math">The new booking brings in €110 less €16.50 in fees, €9 in supplies and utilities, and €54 for cleaning.</p>
      <p>The extra night earns €70 less €10.50 in fees and the same €9 in supplies and utilities.</p>
      <p id="cost-rule">Assumes both offers would be accepted, the other nights stay booked and the final clean costs the same. The host pays for cleaning. Overhead and taxes are excluded.</p>
    </details>
  </div>
</section>
