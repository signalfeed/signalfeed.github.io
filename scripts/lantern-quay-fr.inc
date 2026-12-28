<section id="play" aria-labelledby="jump-title" hidden>
  <div class="pier-copy">
    <p class="tag">Jeu interactif · Réglage du saut</p>
    <h2 id="jump-title">Quand faut-il sauter ?</h2>
    <p>Courez jusqu’au bord de la jetée. Sautez pour attraper la lanterne, puis apportez-la au phare.</p>
  </div>
  <div class="pier-scene">
    <canvas width="288" height="192" role="img" aria-label="Le gardien part de la gauche. Une lanterne est suspendue au-dessus d’une brèche dans la jetée. Le phare se trouve de l’autre côté."></canvas>
    <div class="pier-buttons">
      <button type="button" id="go">Courir</button>
      <button type="button" id="watch">Voir un saut tardif</button>
    </div>
    <p role="status" id="jump-status">Appuyez sur « Courir », puis sur « Sauter » près du bord.</p>
  </div>
  <div class="pier-lab">
    <fieldset>
      <legend>Quand le gardien peut-il sauter ?</legend>
      <label><input type="radio" value="0" name="grace">Jusqu’au bord</label>
      <label><input type="radio" value="3" name="grace" checked>Jusqu’à 50 ms après le bord</label>
    </fieldset>
    <div class="pier-compare">
      <p class="tag">Nombre de départs réussis</p>
      <div><span>Jusqu’au bord</span><b>16</b></div><div class="pier-track"><i></i></div>
      <div><span>Avec 50 ms de plus</span><b>19</b></div><div class="pier-track pier-plus"><i></i></div>
    </div>
    <p>À 60 images par seconde, ces 50 ms vous donnent trois images de plus pour sauter. Changez la règle et rejouez le même saut pour voir la différence.</p>
    <details><summary>Comment lire ces résultats</summary>
      <p>Dans la simulation, le gardien part toujours du même endroit, à la même vitesse. À chaque essai, il saute une image plus tard. Pour réussir, il doit attraper la lanterne et allumer le phare. Les nombres 16 et 19 indiquent le nombre d’instants où le saut réussit. Ils ne mesurent pas les performances des joueurs.</p>
    </details>
  </div>
</section>
