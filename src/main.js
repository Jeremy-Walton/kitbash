import { oklch, formatHex } from "culori";

/* ── Color mode toggle ─────────────────────────────────────────── */

function applyTheme(mode) {
  const root = document.documentElement;
  if (mode === "light" || mode === "dark") {
    root.setAttribute("data-theme", mode);
  } else {
    root.removeAttribute("data-theme");
  }
}

const themeToggle = document.getElementById("theme-toggle");
themeToggle.addEventListener("change", (e) => applyTheme(e.target.value));
applyTheme(themeToggle.querySelector(":checked").value);

/* ── Per-scale tuning controls ─────────────────────────────────── */

const root = document.documentElement;

// One entry per scale, in the same order as the grid columns. `l/c/h` are the
// source color (for the swatch default); on* are the "on" scale defaults that
// differ from the global scale defaults (only neutral does). Neutral has no
// color picker — its source tracks the primary scale.
const SCALES = [
  { key: "primary",        label: "Primary", l: 0.5407, c: 0.1201, h: 254.99, onC: 0.04,  onCAlt: 0.11, onHShift: 20 },
  { key: "neutral",        label: "Neutral", color: false,                    onC: 0.008, onCAlt: 0.02, onHShift: 0  },
  { key: "alerts-danger",  label: "Danger",  l: 0.6311, c: 0.2545, h: 28.85,  onC: 0.04,  onCAlt: 0.11, onHShift: 20 },
  { key: "alerts-info",    label: "Info",    l: 0.6311, c: 0.1159, h: 236.12, onC: 0.04,  onCAlt: 0.11, onHShift: 20 },
  { key: "alerts-notice",  label: "Notice",  l: 0.6311, c: 0.1727, h: 141.88, onC: 0.04,  onCAlt: 0.11, onHShift: 20 },
  { key: "alerts-warning", label: "Warning", l: 0.6311, c: 0.1159, h: 90,     onC: 0.04,  onCAlt: 0.11, onHShift: 20 },
];

// The "on" scale sliders shared by every scale; `value` resolves the default
// for a given scale.
const SLIDERS = [
  { suffix: "on-l-min",       name: "On L min",       min: 0,    max: 1,    step: 0.01,  value: () => 0.12 },
  { suffix: "on-l-max",       name: "On L max",       min: 0,    max: 1,    step: 0.01,  value: () => 0.96 },
  { suffix: "on-l-threshold", name: "On L threshold", min: 0,    max: 1,    step: 0.01,  value: () => 0.62 },
  { suffix: "on-l-steepness", name: "On L steepness", min: 0,    max: 1000, step: 10,    value: () => 1000 },
  { suffix: "on-c",           name: "On C",           min: 0,    max: 0.4,  step: 0.005, value: (s) => s.onC },
  { suffix: "on-c-alt",       name: "On C alt",       min: 0,    max: 0.4,  step: 0.005, value: (s) => s.onCAlt },
  { suffix: "on-h-alt-shift", name: "On H alt shift", min: -180, max: 180,  step: 1,     value: (s) => s.onHShift },
];

function sliderRow(scale, slider) {
  return `
    <label class="control">
      <span class="control__name">${slider.name}</span>
      <input type="range" min="${slider.min}" max="${slider.max}" step="${slider.step}"
        value="${slider.value(scale)}" data-prop="--color-${scale.key}-${slider.suffix}" />
      <output class="control__value"></output>
    </label>`;
}

function colorRow(scale) {
  // Reserve the row's height with an invisible placeholder so columns without a
  // color picker (neutral) stay aligned with the rest.
  if (scale.color === false) {
    return `
      <div class="control control--placeholder" aria-hidden="true">
        <span class="control__name">Color</span>
        <input type="color" />
        <output class="control__value"></output>
      </div>`;
  }
  const hex = formatHex({ mode: "oklch", l: scale.l, c: scale.c, h: scale.h });
  return `
      <label class="control">
        <span class="control__name">Color</span>
        <input type="color" class="scale-color" value="${hex}" />
        <output class="control__value"></output>
      </label>`;
}

function controlsMarkup(scale) {
  return `
    <fieldset class="picker sliders" data-scale="${scale.key}"
      style="--accent: var(--color-${scale.key}-original);">
      <legend>
        ${scale.label}
        <button type="button" class="sliders__reset" data-reset>Reset</button>
      </legend>
      ${colorRow(scale)}
      ${SLIDERS.map((slider) => sliderRow(scale, slider)).join("")}
    </fieldset>`;
}

function syncOutput(input, text) {
  input.parentElement.querySelector("output").value = text;
}

function applyColor(input, key) {
  const { l, c, h } = oklch(input.value);
  root.style.setProperty(`--color-${key}-l`, l.toFixed(4));
  root.style.setProperty(`--color-${key}-c`, c.toFixed(4));
  root.style.setProperty(`--color-${key}-h`, (h ?? 0).toFixed(2)); // h is undefined for greys
  syncOutput(input, input.value.toUpperCase());
}

const stacks = document.querySelectorAll(".grid-6 > .stack");

SCALES.forEach((scale, i) => {
  const stack = stacks[i];
  if (!stack) return;

  stack.insertAdjacentHTML("afterbegin", controlsMarkup(scale));
  const fieldset = stack.querySelector(`[data-scale="${scale.key}"]`);

  const color = fieldset.querySelector(".scale-color");
  if (color) {
    color.addEventListener("input", () => applyColor(color, scale.key));
    syncOutput(color, color.value.toUpperCase()); // label only — keep CSS defaults until touched
  }

  const ranges = [...fieldset.querySelectorAll('input[type="range"]')];
  ranges.forEach((range) => {
    range.addEventListener("input", () => {
      root.style.setProperty(range.dataset.prop, range.value);
      syncOutput(range, range.value);
    });
    syncOutput(range, range.value); // label only
  });

  // Reset clears the inline overrides so the scale falls back to its CSS
  // defaults (e.g. neutral re-follows primary).
  fieldset.querySelector("[data-reset]").addEventListener("click", () => {
    if (color) {
      ["l", "c", "h"].forEach((axis) => root.style.removeProperty(`--color-${scale.key}-${axis}`));
      color.value = color.defaultValue;
      syncOutput(color, color.value.toUpperCase());
    }
    ranges.forEach((range) => {
      root.style.removeProperty(range.dataset.prop);
      range.value = range.defaultValue;
      syncOutput(range, range.value);
    });
  });
});
