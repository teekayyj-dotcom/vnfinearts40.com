# 0006. Bilingual content as typed objects, with no i18n library

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

The site is bilingual, Vietnamese and English, and Vietnamese is the primary language. Phase 1 has perhaps 20 strings: title, dates, venue, intro line, organisers, status label, the locale switch. Phase 2 adds 20 artist bios and 40 artwork records (title, year, medium, dimensions, description), plus About, Visit and Press copy. That is long-form text in two languages. Some of it may be supplied and edited by the organisers rather than developers.

Requirements:

- A missing translation should be caught before deploy, not discovered in production.
- Locale choice persists between visits.
- `<html lang>` reflects the active language. This matters for screen readers, hyphenation and font shaping.

## Decision

- **Types and content** live together in `src/content/exhibition.ts`, so content has no dependency on React or `i18n/`:

  ```ts
  export const LOCALES = ['vi', 'en'] as const
  export type Locale = (typeof LOCALES)[number]
  export const DEFAULT_LOCALE: Locale = 'vi'
  export type Localized<T = string> = Record<Locale, T>

  export const exhibition = {
    title: {
      vi: 'Mỹ thuật Việt Nam: 40 năm Đổi mới (1986-2026)',
      en: 'Vietnamese Fine Arts: 40 Years of Doi Moi (1986-2026)',
    },
    dates: { vi: '21/12/2026 - 03/01/2027', en: '21 December 2026 - 3 January 2027' },
    // venue, intro, organisers[], statusLabel …
    openingDate: '2026-12-21T00:00:00+08:00',
    closingDate: '2027-01-03T23:59:59+08:00',
  } as const satisfies ExhibitionContent
  ```

  Translatable values are `Localized<…>`. Because `Localized` is a `Record`, a missing key fails `npm run typecheck`. Non-translatable facts (ISO timestamps with the Singapore `+08:00` offset, and later counts, slugs and image imports) are plain values. Display dates are hand-written per locale for typographic control. The ISO fields drive logic (countdown, open/ended state, JSON-LD) and must be kept in sync with them. When content moves to Phase 2 types (artists, artworks), put shared types in `content/types.ts` and keep `exhibition.ts` for exhibition data.

- **Components index content directly by locale:** `exhibition.title[locale]`. There is no `t()` helper and no string keys. With `noUncheckedIndexedAccess`, `Record<Locale, string>` indexed by `Locale` is still typed `string`.
- **`src/i18n/`** is split into three files so `eslint-plugin-react-refresh` can enforce that component modules export only components:
  - `localeContext.ts`: `LocaleContext` and `LocaleContextValue`.
  - `LocaleProvider.tsx`: holds the state. The initial value is read from `localStorage['vn40.locale']` in a lazy `useState` initialiser, validated against `LOCALES`, and falls back to `DEFAULT_LOCALE`. Storage errors (privacy mode, or no `window` during prerender) are caught. On change, an effect sets `document.documentElement.lang` and persists the value.
  - `useLocale.ts`: returns **`{ locale, setLocale, toggleLocale }`**, and throws if used outside the provider.
  - `index.ts`: barrel. **Always import from `@/i18n`.**
- `<LocaleProvider>` wraps the app in `app/App.tsx`. `index.html` ships with `lang="vi"` to match the default before JS runs.
- **No i18n library** (i18next, FormatJS, Lingui). There is no ICU pluralisation or message extraction for now. With two locales and mostly static copy, the cost isn't justified.
- Strings are stored in **Unicode NFC**.

## Consequences

- Translations are type-checked, there is no extra runtime, and the whole system is small enough to read in a few minutes.
- Both locales ship in the bundle. This is negligible for Phase 1, but it would matter for 40 artwork descriptions × 2 languages.
- **The locale is not in the URL.** Crawlers see only Vietnamese, and users can't share a link to the English version. Phase 2 must decide on `/en/…` prefixes (with `hreflang` and `<link rel="alternate">`) when the router is added. Locale-in-URL then takes precedence over `localStorage`.
- A returning English visitor briefly sees `lang="vi"` in the static HTML until React mounts. The visible text is rendered by React, so there is no flash of Vietnamese copy.
- Plurals and interpolation are done by hand. That is fine for counts that are fixed (20 artists, 40 works).
- **Content provenance.** Some Phase 1 strings were written or translated by developers, not supplied by the organisers. This includes the Vietnamese organiser names, the Vietnamese venue name and the intro line. They must be confirmed before launch (ARCHITECTURE §15).

### When to move content out of TS, and where

Move off TS objects when **any** of these are true:

1. Artist or artwork content reaches the point where shipping both locales in JS measurably affects the bundle budget (roughly > 30 KB gzip of text).
2. Non-developers (organisers, curators, translators) need to edit content.
3. Content changes on a different schedule from code deploys, e.g. press updates during the exhibition.
4. Copy needs rich text (italics for titles, footnotes, links) beyond plain strings.

Options:

- **JSON per locale** (`content/vi/artworks.json`, `content/en/artworks.json`), loaded with dynamic `import()` for the active locale only. Use this when developers still edit but translators work in files. Validate against the existing TS types at the boundary (e.g. zod) so typecheck-time guarantees become build-time guarantees.
- **MDX per locale** for long-form editorial pages (About, curatorial essay).
- **Headless CMS** (Sanity, Strapi, Directus or similar) when criterion 2 or 3 applies. Content is **fetched at build time** and written into the static build, so hosting stays static and there is no runtime API dependency. This usually goes together with prerendering (ADR 0002 migration path).

Adopt an i18n library only if ICU-style plurals or gender, more locales, or translation-management tooling become necessary. Record that change in a new ADR.

## Alternatives considered

- **react-i18next / i18next.** A mature library, but it is designed for key-based message catalogues and many locales. For two locales and structured content records, keyed strings lose the type link between "artwork 12" and its fields. It also adds about 15–20 KB.
- **FormatJS (react-intl).** Has strong ICU support we don't need, and similar weight.
- **A `t(localized)` helper on the context.** Not needed. Direct indexing is just as short, fully typed, and needs no hook in pure helpers that receive `locale` as an argument.
- **Separate builds per locale** (`/vi`, `/en` as two static sites). Good for SEO, but it doubles deploys and breaks in-page switching. This may come back in practice through prerendered locale-prefixed routes.
- **Locale detection from `navigator.language`.** Not adopted. The organisers' primary audience and language is Vietnamese, so `vi` is the explicit default. This can be revisited with traffic data.
