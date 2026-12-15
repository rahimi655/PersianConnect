# PersianConnect

**Zero-dependency Persian (Farsi/Dari) text utilities for JavaScript** — digit conversion, Arabic-variant normalization, ZWNJ fixing, Jalali calendar conversion, number-to-words, and URL slugs. Runs in Node.js (≥ 18) and in the browser as an ES module.

Persian text breaks software in predictable ways: Arabic keyboards inject `ي` and `ك` where Persian needs `ی` and `ک`, numbers arrive in three different digit sets, the zero-width non-joiner (نیم‌فاصله) gets typed as a plain space, and dates need the Jalali (Solar Hijri) calendar. PersianConnect fixes each of these with small, tested, dependency-free functions.

**▶ Live demo:** https://rahimi655.github.io/PersianConnect/

## Install

```bash
npm install persian-connect
```

Or use it directly in the browser:

```html
<script type="module">
  import { normalizePersian, toJalali } from "./persian-connect.js";
</script>
```

## Usage

```js
import {
  toPersianDigits, toLatinDigits, normalizePersian, fixZwnj,
  formatNumberFa, numberToWordsFa, toJalali, toGregorian,
  formatJalali, slugifyFa, textDirection,
} from "persian-connect";

toPersianDigits("Room 402");            // "Room ۴۰۲"
toLatinDigits("اتاق ۴۰۲");               // "اتاق 402"
normalizePersian("يك كتاب");             // "یک کتاب"  (Arabic ي/ك -> Persian ی/ک)
fixZwnj("می روم و کتاب ها را می خوانم"); // "می‌روم و کتاب‌ها را می‌خوانم"
formatNumberFa(1234567);                 // "۱٬۲۳۴٬۵۶۷"
numberToWordsFa(1234);                   // "یک هزار و دویست و سی و چهار"
toJalali(2026, 3, 21);                   // { jy: 1405, jm: 1, jd: 1 }  (Nowruz)
toGregorian(1405, 1, 1);                 // { gy: 2026, gm: 3, gd: 21 }
formatJalali(2026, 3, 21);               // "۱ فروردین ۱۴۰۵"
slugifyFa("سلام دنیا!");                  // "سلام-دنیا"
textDirection("سلام");                   // "rtl"
```

## API

| Function | What it does |
|---|---|
| `toPersianDigits(str)` | Latin/Arabic-Indic digits → Persian digits (۰۱۲۳…) |
| `toLatinDigits(str)` | Persian/Arabic-Indic digits → Latin digits |
| `normalizePersian(str)` | Arabic-script variants (ي ك ة ى أ إ ؤ, tatweel) → standard Persian |
| `fixZwnj(str)` | Joins می/نمی prefixes and ها/تر/ترین suffixes with ZWNJ instead of a space |
| `isPersian(str)` | True if the text contains Persian/Arabic-script characters |
| `textDirection(str)` | `"rtl"` or `"ltr"` by dominant script |
| `formatNumberFa(n)` | Thousands separators with Persian digits |
| `numberToWordsFa(n)` | Integer → Persian words (supports \|n\| < 10¹⁵, Persian-digit strings too) |
| `toJalali(gy, gm, gd)` | Gregorian → Jalali `{ jy, jm, jd }` |
| `toGregorian(jy, jm, jd)` | Jalali → Gregorian `{ gy, gm, gd }` |
| `isJalaliLeapYear(jy)` | Jalali leap-year check |
| `formatJalali(gy, gm, gd)` | `"۱ فروردین ۱۴۰۵"` style date |
| `slugifyFa(str)` | URL slug that keeps Persian letters |
| `validateNationalCode(str)` | Iranian national code (کد ملی) checksum validation |
| `validateSheba(str)` / `formatSheba(str)` | Iranian IBAN (شماره شبا) mod-97 validation and grouping |
| `normalizePhoneFa(str)` | Iranian mobile → `+98…` international format (or `null`) |
| `moneyToWordsFa(n, unit?)` | Amount in Persian words with unit, for checks/contracts |
| `cleanPersianText(str)` | Full cleanup of pasted Persian text: variants, ZWNJ, spacing, «quotes» |

Jalali conversion uses the arithmetic Birashk algorithm (33-year leap cycles) and is verified by round-trip tests across two centuries.

## Tests

```bash
npm test   # node --test, 14 tests, no dependencies
```

## About

PersianConnect is maintained by [Abdul Ghafor Rahimi](https://github.com/rahimi655) in Houston, Texas, to serve Persian-speaking (Farsi/Dari) users who are underserved by mainstream tooling. Issues and pull requests are welcome — please open an issue before large changes.

## License

[MIT](LICENSE)
