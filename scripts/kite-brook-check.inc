<section class="brook-check" id="check" aria-labelledby="brook-title">
  <div class="brook-question">
    <div class="brook-strip"><span>Kite Brook</span><span>Check the draft</span></div>
    <h2 id="brook-title">Would you publish <em>25 mg/L?</em></h2>
    <p>A draft gives that average for suspended solids on the second visit. Check it against the field notes.</p>
  </div>
  <figure>
    <img src="/work/media/kite-brook-rack.svg" alt="" width="900" height="238">
    <ul aria-label="Readings in milligrams per litre" role="list">
      <li>K01 <b>18</b></li>
      <li>K02 <b>22</b></li>
      <li>K03 <b>48</b></li>
      <li class="brook-gap">K04 <b>No sample</b></li>
      <li>K05 <b>37</b></li>
    </ul>
    <figcaption>Visit 02 · <span>mg/L</span> · Fictional data</figcaption>
  </figure>
  <fieldset>
    <legend>The readings add up to 125. What do you divide by?</legend>
    <input type="radio" id="brook-four" name="brook-choice" aria-controls="brook-feedback">
    <label for="brook-four">4 samples</label>
    <input type="radio" id="brook-five" name="brook-choice" aria-controls="brook-feedback">
    <label for="brook-five">5 stations</label>
    <div id="brook-feedback" role="status" aria-live="polite" aria-atomic="true">
      <p class="brook-wrong"><strong>125 ÷ 5 = 25 mg/L</strong> That’s how the draft got 25. It counted a missing sample as zero. Try counting only the bottles.</p>
      <p class="brook-right"><strong>125 ÷ 4 = 31.25 mg/L</strong> Exactly. No sample came back from the orchard. Report the average across the four stations with readings.</p>
    </div>
  </fieldset>
  <div class="brook-source"><a href="/work/media/kite-brook.pdf#page=2">Check the source table · PDF, page 2 <span aria-hidden="true">↗</span></a></div>
</section>
