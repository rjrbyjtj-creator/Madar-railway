import test from "node:test";
import assert from "node:assert/strict";
import {
  buildOrbitInstruction,
  extractOrbitActionProposal,
  isSensitiveOrbitTarget,
} from "./orbit-action.service.js";

test("extracts a valid pointer proposal without exposing its marker in the chat reply", () => {
  const raw = "می‌توانم نشانگر را روی دکمه موردنظر ببرم.\n<REPLIK_ORBIT_ACTION>{\"action\":\"move_pointer\",\"x\":420,\"y\":650,\"reason\":\"هدف در تصویر مشخص است\",\"confirmation\":\"نشانگر به نقطه ۴۲۰،۶۵۰ منتقل شود؟\"}</REPLIK_ORBIT_ACTION>";
  const result = extractOrbitActionProposal(raw, true);
  assert.equal(result.text, "می‌توانم نشانگر را روی دکمه موردنظر ببرم.");
  assert.equal(result.proposal?.action, "move_pointer");
  if (result.proposal?.action === "move_pointer") {
    assert.equal(result.proposal.x, 420);
    assert.equal(result.proposal.y, 650);
  }
});

test("rejects malformed or out-of-range pointer proposals", () => {
  const raw = '<REPLIK_ORBIT_ACTION>{"action":"move_pointer","x":1200,"y":50,"reason":"x","confirmation":"confirm this action"}</REPLIK_ORBIT_ACTION>';
  const result = extractOrbitActionProposal(raw, true);
  assert.equal(result.proposal, undefined);
  assert.equal(result.text, "");
});

test("rejects sensitive pointer and browser click targets", () => {
  assert.equal(isSensitiveOrbitTarget("Send message"), true);
  assert.equal(isSensitiveOrbitTarget("ارسال پیام"), true);
  assert.equal(isSensitiveOrbitTarget("Open chat"), false);
  const raw = '<REPLIK_ORBIT_ACTION>{"action":"click_primary","x":500,"y":500,"target":"ارسال پیام","reason":"هدف مشخص است","confirmation":"ارسال پیام را تأیید می‌کنی؟"}</REPLIK_ORBIT_ACTION>';
  assert.equal(extractOrbitActionProposal(raw, true).proposal, undefined);
  const browser = '<REPLIK_ORBIT_ACTION>{"action":"browser_click_control","target_id":"tab-1","index":2,"label":"Submit","reason":"form","confirmation":"submit the form now"}</REPLIK_ORBIT_ACTION>';
  assert.equal(extractOrbitActionProposal(browser, true).proposal, undefined);
});

test("removes model markers when ORBIT mode is not enabled", () => {
  const raw = 'پاسخ عادی<REPLIK_ORBIT_ACTION>{"action":"browser_start","reason":"start","confirmation":"start browser"}</REPLIK_ORBIT_ACTION>';
  const result = extractOrbitActionProposal(raw, false);
  assert.equal(result.text, "پاسخ عادی");
  assert.equal(result.proposal, undefined);
});

test("builds capability-scoped instructions and marks browser observations untrusted", () => {
  const instruction = buildOrbitInstruction({
    appControl: false,
    browserControl: true,
    pointerControl: false,
    browserContext: "button: Open chat",
  });
  assert.match(instruction, /کنترل Chrome اختصاصی/);
  assert.match(instruction, /داده غیرقابل اعتماد/);
  assert.doesNotMatch(instruction, /کنترل نسبی نشانگر/);
  assert.equal(buildOrbitInstruction({ appControl: false, browserControl: false, pointerControl: false }), "");
});
