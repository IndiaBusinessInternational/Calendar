# IBI Calendar v1.0

Tamil and Indian calendar for every year from 1900 to 2125, by India Business International.

Live: https://calendar.indiabusinessinternational.online/

## What it does
- Month, year and festival views for any year from 1900 to 2125, with a year picker.
- Tamil month and date on every day, Tamil year name (60-year cycle), lunar month and paksha.
- Important days of every major religion in India, colour coded and filterable: Hindu, Muslim, Christian, Sikh, Jain, Buddhist, Parsi, plus national days (105 rules, about 95 days a year). Each day shows where its date comes from.
- Government holidays: Tamil Nadu list (default) or Central list. The official Tamil Nadu 2026 list is applied; other years are projected and marked so.
- Amavasai, Pournami, Pradosham, Ekadasi, Sankatahara Chathurthi, Shashti, Kiruthigai, Masa Shivaratri, Vasthu days and Subha Muhurtham days (general guide).
- Daily panchangam for the chosen city: tithi, nakshatra, yoga, karana, Moon sign with end times; sunrise, sunset, moonrise, moonset; Nalla Neram, Abhijit, Rahu Kalam, Yamagandam, Kuligai, Soolam, Chandrashtamam; Gowri Panchangam day and night.
- Six languages: Tamil (default), English, Hindi, Malayalam, Telugu, Kannada.
- My events with yearly repeat, undo on delete, backup and restore (JSON), add a year to a phone calendar (.ics), print a month.
- Installable on phones and computers; works offline; light and dark mode; Share button; deep links such as `#2027-01-15`, `#year-2027`, `#festivals-2027`.

## How the dates are worked out
Everything is calculated on the device; there is no server and no cost.
- Sun and Moon positions: astronomy-engine (MIT licence) with the Lahiri ayanamsa (Thiru Kanitham).
- Tamil month starts on the day of the sankranti if it falls before sunset, else the next day.
- Easter and the days around it: Gregorian computus. Fixed days (Christmas, Epiphany, Jamshedi Navroz …): fixed date.
- Hindu, Sikh, Jain and Buddhist lunar days: tithi or nakshatra from Sun and Moon positions with the standard day rules (sunrise, noon, pradosh, moonrise, Holika Dahan Bhadra rule).
- Islamic days: Hijri month starts from the new moon and Yallop's crescent-visibility test (q > 0.1) for the chosen city. It matches 29 Indian month starts 2019–2026. Marked "tentative (moon sighting)".
- Parsi days: Shahenshahi calendar (365-day year, no leap day; Navroz 15 Aug 2024 as anchor).
- Vakya panchangams can differ by a day for some festivals.

## Files
- `index.html`, `app.css` — page and styles
- `js/engine.js` — calendar and panchangam engine
- `js/i18n.js` — all words in six languages
- `js/app.js` — screens, install, share, events
- `lib/astronomy.js` — astronomy-engine
- `sw.js`, `manifest.json`, `icons/`, `og-banner.jpg` — app install and link preview

## Release
Bump the version in `index.html` (`?v=` strings and badge), `js/app.js` (`VERSION` and import strings), `sw.js` (`CACHE` and `SHELL`) and this README together.

India Business International
