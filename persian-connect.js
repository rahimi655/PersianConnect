/**
 * PersianConnect — Persian (Farsi/Dari) text utilities.
 *
 * Zero-dependency helpers for the everyday problems Persian text causes
 * in software: Arabic-script character variants, Persian digits, ZWNJ
 * handling, Jalali (Solar Hijri) calendar conversion, number-to-words,
 * and URL slugs.
 *
 * Works in Node.js (>= 18) and in the browser as an ES module.
 */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹"; // U+06F0..U+06F9
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩"; // U+0660..U+0669
const ZWNJ = "\u200C";

/** Convert Latin/Arabic-Indic digits in a string to Persian digits. */
export function toPersianDigits(input) {
  return String(input).replace(/[0-9٠-٩]/g, (ch) => {
    const latin = "0123456789".indexOf(ch);
    if (latin !== -1) return FA_DIGITS[latin];
    return FA_DIGITS[AR_DIGITS.indexOf(ch)];
  });
}

/** Convert Persian/Arabic-Indic digits in a string to Latin digits. */
export function toLatinDigits(input) {
  return String(input).replace(/[۰-۹٠-٩]/g, (ch) => {
    const fa = FA_DIGITS.indexOf(ch);
    if (fa !== -1) return String(fa);
    return String(AR_DIGITS.indexOf(ch));
  });
}

/**
 * Normalize Arabic-script variants that creep into Persian text from
 * Arabic keyboards and copy-paste:
 *   ي (U+064A) -> ی (U+06CC), ك (U+0643) -> ک (U+06A9),
 *   ة (U+0629) -> ه, ى (U+0649) -> ی, أ/إ -> ا, ؤ -> و,
 *   tatweel (U+0640) removed, Arabic-Indic digits -> Persian digits.
 */
export function normalizePersian(input) {
  return toPersianDigits(String(input))
    .replace(/\u064A/g, "\u06CC") // ي -> ی
    .replace(/\u0643/g, "\u06A9") // ك -> ک
    .replace(/\u0629/g, "\u0647") // ة -> ه
    .replace(/\u0649/g, "\u06CC") // ى -> ی
    .replace(/[\u0623\u0625]/g, "\u0627") // أ إ -> ا
    .replace(/\u0624/g, "\u0648") // ؤ -> و
    .replace(/\u0640/g, ""); // tatweel
}

/**
 * Fix common ZWNJ (zero-width non-joiner, U+200C) mistakes:
 * "می روم" -> "می‌روم", "کتاب ها" -> "کتاب‌ها", "نمی دانم" -> "نمی‌دانم".
 * Handles the prefixes می / نمی and the suffixes ها / های / هایی / تر / ترین
 * when they are separated by a plain space.
 */
export function fixZwnj(input) {
  return String(input)
    .replace(/(^|\s)(ن?می)\s+/g, `$1$2${ZWNJ}`)
    .replace(/\s+(ها|های|هایی|تر|ترین)(?=\s|$|[.,!?؟،؛:])/g, `${ZWNJ}$1`);
}

/** True if the text contains Persian/Arabic-script characters. */
export function isPersian(input) {
  return /[\u0600-\u06FF]/.test(String(input));
}

/** Dominant text direction: "rtl" if Persian/Arabic letters win, else "ltr". */
export function textDirection(input) {
  const s = String(input);
  const rtl = (s.match(/[\u0600-\u06FF]/g) || []).length;
  const ltr = (s.match(/[A-Za-z]/g) || []).length;
  return rtl >= ltr && rtl > 0 ? "rtl" : "ltr";
}

/** Thousands separators with Persian digits: 1234567 -> "۱٬۲۳۴٬۵۶۷". */
export function formatNumberFa(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TypeError("formatNumberFa: not a number");
  const [int, frac] = String(Math.abs(n)).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "\u066C"); // ٬
  const sign = n < 0 ? "-" : "";
  return toPersianDigits(sign + grouped + (frac ? "." + frac : ""));
}

const ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];
const TEENS = ["ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده"];
const TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
const HUNDREDS = ["", "یکصد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"];
const SCALES = ["", "هزار", "میلیون", "میلیارد", "تریلیون"];

function threeDigitsToWords(n) {
  const parts = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest >= 10 && rest < 20) {
    parts.push(TEENS[rest - 10]);
  } else {
    const t = Math.floor(rest / 10);
    const o = rest % 10;
    if (t) parts.push(TENS[t]);
    if (o) parts.push(ONES[o]);
  }
  return parts.join(" و ");
}

/**
 * Spell an integer in Persian words: 1234 -> "یک هزار و دویست و سی و چهار".
 * Supports |n| < 10^15. Accepts Persian-digit strings too.
 */
export function numberToWordsFa(value) {
  let n = typeof value === "string" ? Number(toLatinDigits(value)) : Number(value);
  if (!Number.isInteger(n)) throw new TypeError("numberToWordsFa: integer required");
  if (n === 0) return "صفر";
  if (Math.abs(n) >= 1e15) throw new RangeError("numberToWordsFa: |n| must be < 10^15");
  const negative = n < 0;
  n = Math.abs(n);
  const groups = [];
  let scale = 0;
  while (n > 0) {
    const group = n % 1000;
    if (group) {
      const words = threeDigitsToWords(group);
      groups.unshift(SCALES[scale] ? `${words} ${SCALES[scale]}` : words);
    }
    n = Math.floor(n / 1000);
    scale++;
  }
  return (negative ? "منفی " : "") + groups.join(" و ");
}

/* ------------------------------------------------------------------ */
/* Jalali (Solar Hijri) calendar                                      */
/* Arithmetic conversion (33-year cycle approximation of the          */
/* Birashk algorithm); exact for Jalali years 1300-1500.              */
/* ------------------------------------------------------------------ */

const JALALI_MONTH_DAYS = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];

// Breakpoints of the 33-year leap cycles (Birashk / jalaali algorithm).
const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
];

function jalCal(jy) {
  const breaks = JALALI_BREAKS;
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;
  for (let i = 1; i < bl; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += Math.floor(jump / 33) * 8 + Math.floor((jump % 33) / 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += Math.floor(n / 33) * 8 + Math.floor(((n % 33) + 3) / 4);
  if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
  const leapG = Math.floor(gy / 4) - Math.floor(((Math.floor(gy / 100) + 1) * 3) / 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + Math.floor((jump + 4) / 33) * 33;
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

export function isJalaliLeapYear(jy) {
  return jalCal(jy).leap === 0;
}

function gregorianToJdn(gy, gm, gd) {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return (
    gd + Math.floor((153 * m + 2) / 5) + 365 * y +
    Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
  );
}

function jdnToGregorian(jdn) {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    gy: 100 * b + d - 4800 + Math.floor(m / 10),
    gm: m + 3 - 12 * Math.floor(m / 10),
    gd: e - Math.floor((153 * m + 2) / 5) + 1,
  };
}

function jalaliToJdn(jy, jm, jd) {
  const { gy, march } = jalCal(jy);
  return gregorianToJdn(gy, 3, march) + (jm - 1) * 31 - Math.floor(jm / 7) * (jm - 7) + jd - 1;
}

function jdnToJalali(jdn) {
  const { gy } = jdnToGregorian(jdn);
  let jy = gy - 621;
  const { leap, march } = jalCal(jy);
  const jdn1f = gregorianToJdn(gy, 3, march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + Math.floor(k / 31), jd: (k % 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (leap === 1) k += 1;
  }
  return { jy, jm: 7 + Math.floor(k / 30), jd: (k % 30) + 1 };
}

/** Gregorian date -> Jalali. toJalali(2026, 3, 21) -> { jy: 1405, jm: 1, jd: 1 } */
export function toJalali(gy, gm, gd) {
  return jdnToJalali(gregorianToJdn(gy, gm, gd));
}

/** Jalali date -> Gregorian. toGregorian(1405, 1, 1) -> { gy: 2026, gm: 3, gd: 21 } */
export function toGregorian(jy, jm, jd) {
  return jdnToGregorian(jalaliToJdn(jy, jm, jd));
}

export const JALALI_MONTHS_FA = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

/** "۲۱ اسفند ۱۴۰۴" style formatting of a Gregorian date. */
export function formatJalali(gy, gm, gd) {
  const { jy, jm, jd } = toJalali(gy, gm, gd);
  return toPersianDigits(`${jd} ${JALALI_MONTHS_FA[jm - 1]} ${jy}`);
}

/**
 * URL slug for Persian text: keeps Persian letters, converts spaces to
 * hyphens, drops punctuation. "سلام دنیا!" -> "سلام-دنیا"
 */
export function slugifyFa(input) {
  return normalizePersian(input)
    .trim()
    .replace(/[\s\u200C]+/g, "-")
    .replace(/[^\u0600-\u06FFa-zA-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

/* ------------------------------------------------------------------ */
/* Iranian identifiers, phone numbers, money, and text cleanup        */
/* ------------------------------------------------------------------ */

/**
 * Validate an Iranian national code (کد ملی): 10 digits, last digit is a
 * checksum of the first nine. Accepts Persian digits and separators.
 * validateNationalCode("0499370899") -> true
 */
export function validateNationalCode(input) {
  const digits = toLatinDigits(String(input)).replace(/\D/g, "");
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false; // 0000000000 etc. are invalid
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  const remainder = sum % 11;
  const check = Number(digits[9]);
  return remainder < 2 ? check === remainder : check === 11 - remainder;
}

/**
 * Validate an Iranian Sheba (IBAN, شماره شبا): "IR" + 24 digits, mod-97 = 1.
 * Accepts Persian digits and spaces.
 */
export function validateSheba(input) {
  const s = toLatinDigits(String(input)).replace(/[\s-]/g, "").toUpperCase();
  if (!/^IR\d{24}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const value = ch >= "A" && ch <= "Z" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of value) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}

/** Group a Sheba/IBAN in blocks of four: "IR12 3456 ..." */
export function formatSheba(input) {
  const s = toLatinDigits(String(input)).replace(/[\s-]/g, "").toUpperCase();
  return s.replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Normalize an Iranian mobile number to international format.
 * "0912 345 6789" / "+989123456789" / "۹۱۲۳۴۵۶۷۸۹" -> "+989123456789".
 * Returns null if it is not a recognizable Iranian mobile number.
 */
export function normalizePhoneFa(input) {
  let digits = toLatinDigits(String(input)).replace(/\D/g, "");
  if (digits.startsWith("0098")) digits = digits.slice(4);
  else if (digits.startsWith("98") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return /^9\d{9}$/.test(digits) ? "+98" + digits : null;
}

/**
 * Spell a money amount in Persian words with its unit, the way it is
 * written on checks and contracts:
 * moneyToWordsFa(1250000) -> "یک میلیون و دویست و پنجاه هزار تومان"
 */
export function moneyToWordsFa(amount, unit = "تومان") {
  return `${numberToWordsFa(amount)} ${unit}`;
}

/**
 * Clean up Persian text pasted from PDFs/Word: normalize variants, fix
 * ZWNJ, collapse repeated spaces, remove space before punctuation and
 * ensure one after it, convert straight quotes to «».
 */
export function cleanPersianText(input) {
  return fixZwnj(normalizePersian(input))
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([.,!?؟،؛:])/g, "$1")
    .replace(/([.,!?؟،؛:])(?=\S)/g, "$1 ")
    .replace(/"([^"]*)"/g, "«$1»")
    .trim();
}
