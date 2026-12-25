<section id="cart" aria-labelledby="cart-title" data-free="true" data-effect="loss">
  <div class="shipping">
    <div>
      <h2 id="cart-title">Free shipping at $150</h2>
      <p>Start with $140 in goods and $15 shipping.</p>
      <p class="receipt"><span>$155</span> <span aria-hidden="true">→</span> <b id="paid">$160</b> <span>at checkout</span></p>
    </div>
    <img src="/work/cart-margin/parcel.webp" width="124" height="117" alt="">
  </div>
  <div class="outcomes">
    <p>Customer pays <strong id="spend">+$5</strong></p>
    <p>Shop keeps <strong id="kept">−$4</strong></p>
  </div>
  <p class="sr-only" role="status" aria-atomic="true" id="cart-status"></p>
  <div class="controls" id="cart-controls" hidden>
    <div class="adjust">
      <label for="price">Add-on price <b id="price-label">$20</b></label>
      <input type="range" min="1" max="45" step="1" id="price" value="20">
    </div>
    <div class="adjust">
      <label for="cost">Cost to shop <b id="cost-label">$9</b></label>
      <input type="range" min="0" max="20" step="1" id="cost" value="9">
    </div>
    <label class="upgrade"><input type="checkbox" id="oversize"> A larger parcel costs the shop $4 extra</label>
  </div>
  <div class="takeaway">
    <p id="why">The $15 shipping fee disappears. The extra $5 falls $4 short of covering the item.</p>
    <p id="target">With free shipping, the break-even price is $24.</p>
    <div id="cart-buttons" hidden>
      <button type="button" id="balance">Try $24</button>
      <button type="button" id="restore">Reset</button>
    </div>
  </div>
  <details>
    <summary>Show the calculation</summary>
    <dl>
      <div><dt>Add-on price</dt><dd id="item">+$20</dd></div>
      <div><dt>Shipping fee lost</dt><dd id="lost">−$15</dd></div>
      <div><dt>Change in checkout total</dt><dd id="extra">+$5</dd></div>
      <div><dt>Item cost</dt><dd id="expense">−$9</dd></div>
      <div><dt>Extra postage</dt><dd id="postage">$0</dd></div>
      <div><dt>Change in contribution</dt><dd id="delta">−$4</dd></div>
    </dl>
    <p>All figures are in USD. The original items and their shipping cost stay the same in both orders. Only the add-on and any extra postage change.</p>
  </details>
</section>
