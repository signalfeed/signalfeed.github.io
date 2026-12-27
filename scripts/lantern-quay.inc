<section id="play" aria-labelledby="jump-title" hidden>
  <div class="pier-copy">
    <p class="tag">Playable study · Game balance</p>
    <h2 id="jump-title">How late is too late?</h2>
    <p>Run to the end of the pier. Jump for the lantern and carry it to the lighthouse.</p>
  </div>
  <div class="pier-scene">
    <canvas width="288" height="192" role="img" aria-label="The keeper starts on the left. A lantern hangs above a break in the pier. The lighthouse stands on the far side."></canvas>
    <div class="pier-buttons">
      <button type="button" id="go">Run</button>
      <button type="button" id="watch">Watch a late jump</button>
    </div>
    <p role="status" id="jump-status">Press Run, then press Jump near the edge.</p>
  </div>
  <div class="pier-lab">
    <fieldset>
      <legend>When can the keeper jump?</legend>
      <label><input type="radio" value="0" name="grace">Up to the edge</label>
      <label><input type="radio" value="3" name="grace" checked>Up to 50 ms past it</label>
    </fieldset>
    <div class="pier-compare">
      <p class="tag">Successful jump timings</p>
      <div><span>Up to the edge</span><b>16</b></div><div class="pier-track"><i></i></div>
      <div><span>With 50 ms extra</span><b>19</b></div><div class="pier-track pier-plus"><i></i></div>
    </div>
    <p>At 60 frames a second, the extra time gives you three more frames to jump. Switch the rule and replay the same run to feel the difference.</p>
    <details><summary>How we tested it</summary>
      <p>We held the run speed and starting point constant, then tried one jump per run, a frame later each time. A win means catching the lantern and lighting the tower. The counts describe the simulation. We haven’t measured player success rates.</p>
    </details>
  </div>
</section>
