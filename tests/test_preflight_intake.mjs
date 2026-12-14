import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(path.join(root, "preflight-intake.html"), "utf8");
const scriptMatch = html.match(/<script>\s*(\(\(\) => \{[\s\S]*?\}\)\(\);)\s*<\/script>/);
if (!scriptMatch) throw new Error("inline intake script not found");
const script = scriptMatch[1];

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
const tick = () => new Promise((resolve) => realSetTimeout(resolve, 0));

class FakeElement {
  constructor(id) {
    this.id = id;
    this.value = "";
    this.hidden = false;
    this.disabled = false;
    this.textContent = "";
    this.customValidity = "";
    this.focused = false;
    this.listeners = new Map();
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  dispatch(type, event = {}) {
    const listener = this.listeners.get(type);
    if (listener) listener(event);
  }

  setCustomValidity(message) {
    this.customValidity = message;
  }

  reportValidity() {
    return !this.customValidity;
  }

  focus() {
    this.focused = true;
  }
}

class FakeFormData {
  constructor(form) {
    this.entries = Object.entries(form.fields).filter(([name]) => !form.controls[name].disabled);
  }

  *[Symbol.iterator]() {
    yield* this.entries;
  }
}

function createHarness() {
  const form = new FakeElement("form");
  const pageInput = new FakeElement("intake-pages");
  const submitButton = new FakeElement("submit");
  const errorBox = new FakeElement("intake-error");
  const errorText = new FakeElement("intake-error-text");
  const retryButton = new FakeElement("intake-retry");
  const status = new FakeElement("intake-status");

  form.fields = {
    name: "Example buyer",
    source:"preflight-intake", payment_status:"payment claimed; verify Stripe receipt", _honey:"",
    email: "buyer@example.com",
    stripe_receipt: "TEST-123",
    page_count: "200",
    file_url: "https://example.com/public.pdf",
    notes: "Check the heading structure",
    confirm: "yes",
    _next: "https://signalfeed.dev/preflight-received.html",
  };
  form.controls = Object.fromEntries(Object.keys(form.fields).map(name =>
    [name, name === "page_count" ? pageInput : new FakeElement(name)]
  ));
  form.querySelectorAll = selector => {
    assert.equal(selector, "input:enabled, textarea:enabled");
    return Object.values(form.controls).filter(field => !field.disabled);
  };
  form.valid = true;
  form.reportValidity = () => form.valid;
  form.querySelector = (selector) => {
    if (selector === "#intake-pages") return pageInput;
    if (selector === 'button[type="submit"]') return submitButton;
    return null;
  };

  pageInput.value = "200";
  submitButton.textContent = "Send the file details";
  errorBox.hidden = true;
  errorText.textContent = "We could not confirm that the form was sent. Your details are still on this page.";
  retryButton.disabled = false;
  status.hidden = true;

  const elements = {
    "intake-pages": pageInput,
    "intake-error": errorBox,
    "intake-error-text": errorText,
    "intake-retry": retryButton,
    "intake-status": status,
  };

  const window = {
    acceptances: 0,
    sfPreflightAccepted() { this.acceptances++; },
    location: {
      assigned: null,
      assign(url) {
        this.assigned = url;
      },
    },
  };

  const document = {
    querySelector(selector) {
      return selector === ".intake-form" ? form : null;
    },
    getElementById(id) {
      return elements[id] || null;
    },
  };

  const state = { mode: "accept", calls: [] };
  const fetch = (url, options) => {
    state.calls.push({ url, options });
    return new Promise((resolve, reject) => {
      if (options.signal) {
        options.signal.addEventListener("abort", () => {
          const error = new Error("Aborted");
          error.name = "AbortError";
          reject(error);
        });
      }
      if (state.mode === "accept") {
        resolve({ok:true,status:200,text:async()=>url.includes('formsubmit.co')?'{"success":"true"}':'{}'});
      } else if (state.mode === "reject") {
        resolve({
          ok: true,status:200,
          text: async () => JSON.stringify({errors:[{}]}),
        });
      } else if (state.mode === "network") {
        reject(new TypeError("Failed to fetch"));
      }
    });
  };

  let timeoutCallback = null;
  const setTimeoutFake = (callback, delay) => {
    if (delay === 15000) {
      timeoutCallback = callback;
      return 1;
    }
    return realSetTimeout(callback, delay);
  };
  const clearTimeoutFake = (id) => {
    if (id === 1) {
      timeoutCallback = null;
      return;
    }
    realClearTimeout(id);
  };

  const errors = [];
  const consoleFake = {
    error(...args) {
      errors.push(args);
    },
  };

  const context = vm.createContext({
    document,
    window,
    FormData: FakeFormData,
    fetch,
    AbortController,
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    console: consoleFake,
  });
  vm.runInContext(script, context);

  return {
    form,
    pageInput,
    submitButton,
    errorBox,
    errorText,
    retryButton,
    status,
    window,
    state,
    errors,
    getTimeout: () => timeoutCallback,
    setPages(value) {
      pageInput.value = value;
      form.fields.page_count = value;
    },
    async submit() {
      form.dispatch("submit", { preventDefault() {} });
      await tick();
      await tick();
    },
    async retry() {
      retryButton.dispatch("click");
      await tick();
      await tick();
    },
  };
}

function primary(call) {
  assert.equal(call.url,'https://api.hsforms.com/submissions/v3/integration/submit/248364436/b1ef5dee-e057-4fe8-836e-68f6f256f1af');
  const {fields,context}=JSON.parse(call.options.body);
  assert.equal(context.pageUri,'https://signalfeed.dev/preflight-intake.html');
  assert.deepEqual(fields.map(f=>f.name),['email','message']);
  const order=JSON.parse(fields[1].value);
  assert.equal(order.email,fields[0].value);
  assert.equal(order.payment_status,'payment claimed; verify Stripe receipt');
  return order;
}
test("accepted submission redirects only after the intake accepts" , async () => {
  const h = createHarness();
  h.state.mode = "accept";
  h.setPages("200");
  await h.submit();

  assert.equal(h.state.calls.length, 1);
  assert.equal(h.window.location.assigned, "preflight-received.html");
  assert.equal(h.window.acceptances, 1);
  assert.equal(h.errorBox.hidden, true);
  assert.match(h.status.textContent, /Details received/);
  assert.equal(h.state.calls[0].options.headers.Accept, "application/json");
  assert.equal(primary(h.state.calls[0]).page_count, "200");
});

test("rejected submission keeps details and shows retry plus fallback", async () => {
  const h = createHarness();
  h.state.mode = "reject";
  h.setPages("200");
  await h.submit();

  assert.equal(h.state.calls.length, 1);
  assert.equal(h.window.location.assigned, null);
  assert.equal(h.window.acceptances, 0);
  assert.equal(h.errorBox.hidden, false);
  assert.match(h.errorText.textContent, /could not confirm/);
  assert.equal(h.retryButton.disabled, false);
  assert.equal(h.submitButton.disabled, false);
  assert.equal(h.pageInput.value, "200");
  assert.equal(h.form.fields.email, "buyer@example.com");
});

test("timeout keeps details and shows the 15 second message", async () => {
  const h = createHarness();
  h.state.mode = "timeout";
  h.setPages("200");
  await h.submit();

  assert.equal(h.state.calls.length, 1);
  assert.equal(typeof h.getTimeout(), "function");
  h.getTimeout()();
  await tick();
  await tick();

  assert.equal(h.window.location.assigned, null);
  assert.equal(h.window.acceptances, 0);
  assert.equal(h.errorBox.hidden, false);
  assert.match(h.errorText.textContent, /15 seconds/);
  assert.equal(h.retryButton.disabled, false);
  assert.equal(h.pageInput.value, "200");
});

test("pending order captures all fields before locking and permits corrections after a timeout", async () => {
  const h = createHarness();
  h.state.mode = "timeout";
  await h.submit();
  assert.ok(Object.values(h.form.controls).every(field => field.disabled));
  const { _next, ...expected } = h.form.fields;
  const {_honey,...publicFields}=expected;
  assert.deepEqual(primary(h.state.calls[0]), publicFields);
  await h.submit();
  assert.equal(h.state.calls.length, 1);
  h.getTimeout()();
  await tick();
  assert.ok(Object.values(h.form.controls).every(field => !field.disabled));
  h.form.fields.notes = "Updated notes after timeout";
  h.state.mode = "accept";
  await h.retry();
  assert.match(h.state.calls[1].url,/^https:\/\/formsubmit\.co\/ajax\//);
  assert.deepEqual(JSON.parse(h.state.calls[1].options.body), { ...expected, notes: h.form.fields.notes });
  assert.equal(h.window.acceptances, 1);
});

test("200 pages is accepted", async () => {
  const h = createHarness();
  h.state.mode = "accept";
  h.setPages("200");
  await h.submit();

  assert.equal(h.state.calls.length, 1);
  assert.equal(primary(h.state.calls[0]).page_count, "200");
  assert.equal(h.window.location.assigned, "preflight-received.html");
  assert.equal(h.window.acceptances, 1);
});

test("201 pages is blocked before any request", async () => {
  const h = createHarness();
  h.state.mode = "accept";
  h.setPages("201");
  await h.submit();

  assert.equal(h.state.calls.length, 0);
  assert.equal(h.window.location.assigned, null);
  assert.equal(h.window.acceptances, 0);
  assert.match(h.pageInput.customValidity, /1 to 200/);
  assert.equal(h.pageInput.focused, true);
});

test("retry sends again after a rejected submission", async () => {
  const h = createHarness();
  h.state.mode = "reject";
  h.setPages("200");
  await h.submit();
  assert.equal(h.errorBox.hidden, false);
  assert.ok(Object.values(h.form.controls).every(field => !field.disabled));

  h.state.mode = "accept";
  await h.retry();

  assert.equal(h.state.calls.length, 2);
  assert.equal(h.window.location.assigned, "preflight-received.html");
  assert.equal(h.window.acceptances, 1);
  assert.equal(h.errorBox.hidden, true);
});

test("no automatic forwarding, no second submission after acceptance", async()=>{
  const h=createHarness();
  await h.submit();await h.submit();
  assert.equal(h.state.calls.length,1);
  assert.equal(h.window.acceptances,1);
});
test("honeypot blocks sending", async()=>{
  const h=createHarness();h.form.fields._honey='filled';await h.submit();
  assert.equal(h.state.calls.length,0);
  assert.equal(h.window.location.assigned,null);
});
