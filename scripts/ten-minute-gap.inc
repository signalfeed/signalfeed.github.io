<section class="gap-model" aria-labelledby="gap-heading">
  <img width="1600" height="900" src="/work/media/ten-minute-gap.webp" alt="A yellow layout robot traces a floor plan. The 30-shift trial costs S$80 per shift.">
  <div class="gap-body">
    <h2 id="gap-heading">Where do the 150 minutes go?</h2>
    <p id="gap-rule">The crew saves 150 minutes every shift. Each hour of paid overtime avoided saves S$48.</p>
    <div id="gap-controls" hidden>
      <label for="gap-overtime">Overtime avoided per shift <strong id="gap-value">90 min</strong></label>
      <input id="gap-overtime" type="range" min="0" max="150" step="1" value="90" aria-valuetext="90 minutes" aria-describedby="gap-rule">
      <div class="gap-presets">
        <button type="button" data-minutes="90">90 min · Start</button>
        <button type="button" data-minutes="100">100 min · Break even</button>
        <button type="button" data-minutes="120">120 min</button>
      </div>
    </div>
    <div class="gap-bars" aria-hidden="true"><div id="gap-bar"></div></div>
    <div class="gap-split">
      <span><b id="gap-paid">90 min</b> less overtime</span>
      <span><b id="gap-free">60 min</b> for other work</span>
    </div>
    <dl class="gap-cost">
      <div><dt>Overtime saved over 30 shifts</dt><dd id="gap-saved">S$2,160</dd></div>
      <div><dt>Trial cost</dt><dd>S$2,400</dd></div>
    </dl>
    <p class="gap-result" role="status" aria-atomic="true"><strong id="gap-net">S$240 short</strong><span id="gap-why">Cut another 10 minutes of overtime per shift to break even.</span></p>
    <details><summary>How the numbers work</summary>
      <p>Setup costs S$600. Rental costs S$60 for each of 30 shifts. That works out to S$80 per shift, the cost of 100 minutes of overtime.</p>
      <p>Moving a minute from other work to overtime savings adds S$0.80 per shift, or S$24 across the trial. Time spent on other tasks adds no cash savings here. All amounts are in Singapore dollars.</p>
    </details>
  </div>
</section>
