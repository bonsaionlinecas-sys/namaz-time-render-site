"use strict";

const FIRST = "1950-01-01";
const LAST = "2100-12-31";
const HIJRI_METHODS = ["islamic-civil", "islamic-umalqura"];

function civilDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < FIRST || value > LAST) return null;
  const date = new Date(value + "T12:00:00Z");
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function shiftedDate(date, offset) {
  const next = new Date(date.valueOf());
  next.setUTCDate(next.getUTCDate() + offset);
  const value = next.toISOString().slice(0, 10);
  return civilDate(value) ? value : null;
}

function localDateValue(now) {
  return [String(now.getFullYear()).padStart(4, "0"), String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")].join("-");
}

function createCalendarFormatters(locale) {
  return HIJRI_METHODS.map(calendar => {
    const options = { calendar, timeZone: "UTC", day: "numeric", year: "numeric" };
    const display = new Intl.DateTimeFormat(locale, { ...options, month: "long" });
    if (display.resolvedOptions().calendar !== calendar) return null;
    const numeric = new Intl.DateTimeFormat("en-GB", { ...options, month: "numeric" });
    const short = new Intl.DateTimeFormat(locale, { calendar, timeZone: "UTC", day: "numeric", month: "short" });
    return { display, numeric, short };
  });
}

function dateKey(formatter, date) {
  return formatter.formatToParts(date)
    .filter(({ type }) => type === "day" || type === "month" || type === "year")
    .map(({ type, value }) => type + ":" + value)
    .join("/");
}

function calculateDay(value, locale, formatters = createCalendarFormatters(locale)) {
  const date = civilDate(value);
  if (date === null) return null;
  const gregorian = new Intl.DateTimeFormat(locale, {
    calendar: "gregory", timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const dates = formatters.map(f => f === null ? null : f.display.format(date));
  const match = formatters.every(Boolean)
    ? dateKey(formatters[0].numeric, date) === dateKey(formatters[1].numeric, date)
    : null;
  return { gregorian: gregorian.format(date), dates, match, nearby: [-3, -2, -1, 0, 1, 2, 3]
    .map(offset => shiftedDate(date, offset)).filter(Boolean) };
}

function mountCalendar() {
  const locale = document.documentElement.lang === "ru" ? "ru-RU" : "en-GB";
  const copy = document.body.dataset;
  const form = document.querySelector("#choose-date");
  const field = document.querySelector("#gregorian");
  const selected = document.querySelector("#chosen-day");
  const comparison = document.querySelector("#comparison");
  const days = document.querySelector("#days");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const outputs = [document.querySelector("#civil-result"), document.querySelector("#umm-result")];
  const formatters = createCalendarFormatters(locale);
  const keys = new Intl.DateTimeFormat(locale, {
    calendar: "gregory", timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
  });
  let activeValue = "";

  function render(value) {
    const date = civilDate(value);
    const day = calculateDay(value, locale, formatters);
    if (!day) {
      comparison.textContent = copy.error;
      comparison.className = "notice";
      return;
    }

    activeValue = value;
    field.value = value;
    selected.textContent = day.gregorian;
    outputs.forEach((element, index) => { element.textContent = day.dates[index] || "—"; });
    comparison.textContent = day.match === null ? copy.unsupported : day.match ? copy.same : copy.different;
    comparison.className = day.match === true ? "coincides" : "notice";
    previous.disabled = shiftedDate(date, -1) === null;
    next.disabled = shiftedDate(date, 1) === null;
    days.replaceChildren();

    for (const nearbyValue of day.nearby) {
      const nearbyDate = civilDate(nearbyValue);
      const item = document.createElement("li");
      const button = document.createElement("button");
      const primary = document.createElement("span");
      const secondary = document.createElement("small");
      button.type = "button";
      button.dataset.date = nearbyValue;
      if (nearbyValue === value) button.setAttribute("aria-current", "date");
      primary.textContent = keys.format(nearbyDate);
      secondary.textContent = formatters[0]?.short.format(nearbyDate) || "—";
      button.append(primary, secondary);
      item.append(button);
      days.append(item);
    }
  }

  function step(offset) {
    const current = civilDate(activeValue);
    if (!current) return;
    const value = shiftedDate(current, offset);
    if (value) render(value);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    render(field.value);
  });
  document.querySelector("#today").addEventListener("click", () => render(localDateValue(new Date())));
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  days.addEventListener("click", event => {
    const value = event.target.closest("button[data-date]")?.dataset.date;
    if (!value) return;
    render(value);
    days.querySelector("[aria-current='date']")?.focus();
  });
  render(localDateValue(new Date()));
}

if (typeof module !== "undefined") module.exports = { civilDate, shiftedDate, localDateValue, createCalendarFormatters, calculateDay };
if (typeof document !== "undefined") mountCalendar();
