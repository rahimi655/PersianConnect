import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toPersianDigits, toLatinDigits, normalizePersian, fixZwnj,
  isPersian, textDirection, formatNumberFa, numberToWordsFa,
  isJalaliLeapYear, toJalali, toGregorian, formatJalali, slugifyFa,
} from "./persian-connect.js";

test("digits round-trip", () => {
  assert.equal(toPersianDigits("Room 402, year 2026"), "Room ۴۰۲, year ۲۰۲۶");
  assert.equal(toLatinDigits("اتاق ۴۰۲"), "اتاق 402");
  assert.equal(toPersianDigits("٤٠٢"), "۴۰۲"); // Arabic-Indic -> Persian
});

test("normalizePersian fixes Arabic variants", () => {
  assert.equal(normalizePersian("يك كتاب"), "یک کتاب");
  assert.equal(normalizePersian("مدرسة"), "مدرسه");
});

test("fixZwnj joins prefixes and suffixes", () => {
  assert.equal(fixZwnj("می روم"), "می‌روم");
  assert.equal(fixZwnj("نمی دانم"), "نمی‌دانم");
  assert.equal(fixZwnj("کتاب ها"), "کتاب‌ها");
  assert.equal(fixZwnj("بزرگ ترین"), "بزرگ‌ترین");
});

test("direction detection", () => {
  assert.equal(isPersian("سلام"), true);
  assert.equal(isPersian("hello"), false);
  assert.equal(textDirection("سلام دنیا"), "rtl");
  assert.equal(textDirection("hello world"), "ltr");
});

test("formatNumberFa", () => {
  assert.equal(formatNumberFa(1234567), "۱٬۲۳۴٬۵۶۷");
  assert.equal(formatNumberFa(-42), "-۴۲");
});

test("numberToWordsFa", () => {
  assert.equal(numberToWordsFa(0), "صفر");
  assert.equal(numberToWordsFa(7), "هفت");
  assert.equal(numberToWordsFa(19), "نوزده");
  assert.equal(numberToWordsFa(42), "چهل و دو");
  assert.equal(numberToWordsFa(1234), "یک هزار و دویست و سی و چهار");
  assert.equal(numberToWordsFa(1000000), "یک میلیون");
  assert.equal(numberToWordsFa("۲۵"), "بیست و پنج");
  assert.throws(() => numberToWordsFa(1.5), TypeError);
});

test("Jalali conversion anchors", () => {
  assert.deepEqual(toJalali(2026, 3, 21), { jy: 1405, jm: 1, jd: 1 }); // Nowruz 1405
  assert.deepEqual(toJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 }); // Nowruz 1404
  assert.deepEqual(toJalali(1979, 2, 11), { jy: 1357, jm: 11, jd: 22 });
  assert.deepEqual(toGregorian(1405, 1, 1), { gy: 2026, gm: 3, gd: 21 });
  assert.deepEqual(toGregorian(1403, 12, 30), { gy: 2025, gm: 3, gd: 20 }); // 1403 leap
});

test("Jalali round-trip over two centuries", () => {
  for (let gy = 1925; gy <= 2125; gy += 7) {
    for (const [gm, gd] of [[1, 1], [3, 20], [3, 21], [6, 15], [12, 31]]) {
      const j = toJalali(gy, gm, gd);
      assert.deepEqual(toGregorian(j.jy, j.jm, j.jd), { gy, gm, gd });
    }
  }
});

test("leap years", () => {
  assert.equal(isJalaliLeapYear(1403), true);
  assert.equal(isJalaliLeapYear(1404), false);
  assert.equal(isJalaliLeapYear(1399), true);
});

test("formatJalali and slugifyFa", () => {
  assert.equal(formatJalali(2026, 3, 21), "۱ فروردین ۱۴۰۵");
  assert.equal(slugifyFa("سلام دنیا!"), "سلام-دنیا");
  assert.equal(slugifyFa("يك كتاب خوب"), "یک-کتاب-خوب");
});

import {
  validateNationalCode, validateSheba, formatSheba,
  normalizePhoneFa, moneyToWordsFa, cleanPersianText,
} from "./persian-connect.js";

test("validateNationalCode checksum", () => {
  assert.equal(validateNationalCode("0499370899"), true);
  assert.equal(validateNationalCode("۰۴۹۹۳۷۰۸۹۹"), true);
  assert.equal(validateNationalCode("0499370898"), false);
  assert.equal(validateNationalCode("1111111111"), false);
  assert.equal(validateNationalCode("123"), false);
});

test("validateSheba mod-97", () => {
  assert.equal(validateSheba("IR062960000000100324200001"), true);
  assert.equal(validateSheba("IR06 2960 0000 0010 0324 2000 01"), true);
  assert.equal(validateSheba("IR072960000000100324200001"), false);
  assert.equal(formatSheba("IR062960000000100324200001"), "IR06 2960 0000 0010 0324 2000 01");
});

test("normalizePhoneFa", () => {
  assert.equal(normalizePhoneFa("0912 345 6789"), "+989123456789");
  assert.equal(normalizePhoneFa("+98 912 345 6789"), "+989123456789");
  assert.equal(normalizePhoneFa("۹۱۲۳۴۵۶۷۸۹"), "+989123456789");
  assert.equal(normalizePhoneFa("02112345678"), null); // landline, not mobile
});

test("moneyToWordsFa and cleanPersianText", () => {
  assert.equal(moneyToWordsFa(1250000), "یک میلیون و دویست و پنجاه هزار تومان");
  assert.equal(cleanPersianText('سلام   دنيا ! "خوبي" ؟'), "سلام دنیا! «خوبی»؟");
});
