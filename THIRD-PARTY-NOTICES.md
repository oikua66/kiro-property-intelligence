# Third-party notices

The MIT licence in `LICENSE` covers the project's own code and documents. The files listed here are not the project's
own work: they keep their own licences, given below. Status 2026-11-28 (K-045). Not legal advice.

## 1. Photos in the fictional demo examples
Source: Wikimedia Commons; licences checked on the Commons pages on 2026-11-28 (`docs/handover/THIRD_PARTY_LICENCES.md` A.2).
Changes: all photos resized (house: 900 px, apartment: 1100 px), re-encoded as JPEG; `h2.jpg` cropped. The photos are
also embedded (base64) in `fixtures/intake/demo-house.ts` and `fixtures/intake/demo-photos.ts` as the same files.

| File | Title on Wikimedia Commons | Author | Licence |
|---|---|---|---|
| `fixtures/intake/demo-house/h1.jpg` | [2026-06-13 Beočin 01.jpg](https://commons.wikimedia.org/wiki/File:2026-06-13_Beo%C4%8Din_01.jpg) | Alexkom000 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `fixtures/intake/demo-house/h2.jpg` | [House in Bački Gračac.jpg](https://commons.wikimedia.org/wiki/File:House_in_Ba%C4%8Dki_Gra%C4%8Dac.jpg) | unknown (Commons: public domain assumed) | Public domain |
| `fixtures/intake/demo-house/h3.jpg` | [Insulating attic (49525467656).jpg](https://commons.wikimedia.org/wiki/File:Insulating_attic_(49525467656).jpg) | USFWS Mountain Prairie | Public domain (US federal work) |
| `fixtures/intake/demo-house/h4.jpg` | [Ausblühungen.JPG](https://commons.wikimedia.org/wiki/File:Ausbl%C3%BChungen.JPG) | User:Mattes | Public domain |
| `fixtures/intake/demo-house/h5.jpg` | [A water damaged public house wall in Broadstairs Kent England.jpg](https://commons.wikimedia.org/wiki/File:A_water_damaged_public_house_wall_in_Broadstairs_Kent_England.jpg) | Acabashi | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The resized copy in this repository is offered under CC BY-SA 4.0 as well (ShareAlike); it is not covered by the MIT licence |
| `fixtures/intake/demo-house/h6.jpg` | [Boiler and Cylinder.jpg](https://commons.wikimedia.org/wiki/File:Boiler_and_Cylinder.jpg) | Andy Butkaj | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `fixtures/intake/demo-house/h7.jpg`, `fixtures/intake/demo-photos/p5.jpg` | [Pae 64 - fuse box from previous owner.JPG](https://commons.wikimedia.org/wiki/File:Pae_64_-_fuse_box_from_previous_owner.JPG) | Dmitry G | Public domain |
| `fixtures/intake/demo-house/h8.jpg` | [Old Wooden Window in an Old Tenement House (38865020890).jpg](https://commons.wikimedia.org/wiki/File:Old_Wooden_Window_in_an_Old_Tenement_House_(38865020890).jpg) | freestocks.org | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `fixtures/intake/demo-photos/p1.jpg` | [Living room (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Living_room_(Unsplash).jpg) | Jarosław Ceborski | CC0 1.0 |
| `fixtures/intake/demo-photos/p2.jpg` | [Empty apartment in Berlin with fitted kitchen and chair 2.jpg](https://commons.wikimedia.org/wiki/File:Empty_apartment_in_Berlin_with_fitted_kitchen_and_chair_2.jpg) | SmashingIt99 | CC0 1.0 |
| `fixtures/intake/demo-photos/p3.jpg` | [Very small bathroom in Karlsruhe, Germany.jpg](https://commons.wikimedia.org/wiki/File:Very_small_bathroom_in_Karlsruhe,_Germany.jpg) | Lmqay | CC0 1.0 |
| `fixtures/intake/demo-photos/p4.jpg` | [Ceiling sheetrock damaged by water so paint was peeling.jpg](https://commons.wikimedia.org/wiki/File:Ceiling_sheetrock_damaged_by_water_so_paint_was_peeling.jpg) | Tomwsulcer | CC0 1.0 |

Project material (fictional, MIT): `plan.jpg`, `osnova-kuce.pdf`, `izvod-katastar.pdf` (made by `make-docs.mjs`); the
character drawings in `public/characters/` and `docs/assets/characters/` (original artwork of the project).

## 2. Fonts
| Font | Where | Licence |
|---|---|---|
| IBM Plex Sans, IBM Plex Sans Hebrew, IBM Plex Mono (© IBM Corp.) | web page, `public/fonts/*.woff2` | SIL Open Font License 1.1, `public/fonts/OFL-ibm-plex-sans.txt` |
| Caveat (© The Caveat Project Authors) | web page, `public/fonts/caveat-*.woff2` | SIL Open Font License 1.1, `public/fonts/OFL-caveat.txt` |
| DejaVu Sans (`dejavu-fonts-ttf` 2.37.3) | embedded in the generated PDF reports | Bitstream Vera / Arev licence, text in §4 |

pdfkit ships Adobe AFM font-metric files (`pdfkit/js/data/*.afm`) with their Adobe copyright header kept unchanged.

## 3. npm packages shipped with the product (production dependency tree, `package-lock.json`)
Development-only packages (TypeScript, tsx, jsdom, pg-mem, type definitions) are not shipped and are not listed.

| Package | Version | Licence |
|---|---|---|
| `@aws-sdk/checksums` | 3.1002.5 | Apache-2.0 |
| `@aws-sdk/client-s3` | 3.1171.0 | Apache-2.0 |
| `@aws-sdk/core` | 3.981.0 | Apache-2.0 |
| `@aws-sdk/credential-provider-env` | 3.972.84 | Apache-2.0 |
| `@aws-sdk/credential-provider-http` | 3.972.86 | Apache-2.0 |
| `@aws-sdk/credential-provider-ini` | 3.973.30 | Apache-2.0 |
| `@aws-sdk/credential-provider-login` | 3.972.92 | Apache-2.0 |
| `@aws-sdk/credential-provider-node` | 3.972.97 | Apache-2.0 |
| `@aws-sdk/credential-provider-process` | 3.972.84 | Apache-2.0 |
| `@aws-sdk/credential-provider-sso` | 3.973.28 | Apache-2.0 |
| `@aws-sdk/credential-provider-web-identity` | 3.972.90 | Apache-2.0 |
| `@aws-sdk/middleware-sdk-s3` | 3.972.89 | Apache-2.0 |
| `@aws-sdk/nested-clients` | 3.998.3 | Apache-2.0 |
| `@aws-sdk/signature-v4-multi-region` | 3.996.52 | Apache-2.0 |
| `@aws-sdk/token-providers` | 3.1166.0 | Apache-2.0 |
| `@aws-sdk/types` | 3.975.1 | Apache-2.0 |
| `@aws-sdk/xml-builder` | 3.972.43 | Apache-2.0 |
| `@aws/lambda-invoke-store` | 0.3.0 | Apache-2.0 |
| `@napi-rs/keyring` | 1.3.0 | MIT |
| `@napi-rs/keyring-darwin-arm64` | 1.3.0 | MIT |
| `@napi-rs/keyring-darwin-x64` | 1.3.0 | MIT |
| `@napi-rs/keyring-freebsd-x64` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-arm-gnueabihf` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-arm64-gnu` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-arm64-musl` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-riscv64-gnu` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-x64-gnu` | 1.3.0 | MIT |
| `@napi-rs/keyring-linux-x64-musl` | 1.3.0 | MIT |
| `@napi-rs/keyring-win32-arm64-msvc` | 1.3.0 | MIT |
| `@napi-rs/keyring-win32-ia32-msvc` | 1.3.0 | MIT |
| `@napi-rs/keyring-win32-x64-msvc` | 1.3.0 | MIT |
| `@neon/config` | 1.11.3 | Apache-2.0 |
| `@neon/env` | 1.6.15 | Apache-2.0 |
| `@neon/sdk` | 7.10.0 | Apache-2.0 |
| `@noble/ciphers` | 1.3.0 | MIT |
| `@noble/hashes` | 1.8.0 | MIT |
| `@smithy/core` | 3.41.0 | Apache-2.0 |
| `@smithy/credential-provider-imds` | 4.5.2 | Apache-2.0 |
| `@smithy/fetch-http-handler` | 5.8.1 | Apache-2.0 |
| `@smithy/node-http-handler` | 4.14.2 | Apache-2.0 |
| `@smithy/signature-v4` | 5.7.5 | Apache-2.0 |
| `@smithy/types` | 4.20.0 | Apache-2.0 |
| `@supabase/auth-js` | 2.119.0 | MIT |
| `@supabase/functions-js` | 2.119.0 | MIT |
| `@supabase/phoenix` | 0.4.5 | MIT |
| `@supabase/postgrest-js` | 2.119.0 | MIT |
| `@supabase/realtime-js` | 2.119.0 | MIT |
| `@supabase/storage-js` | 2.119.0 | MIT |
| `@supabase/supabase-js` | 2.119.0 | MIT |
| `@swc/helpers` | 0.5.24 | Apache-2.0 |
| `@vercel/blob` | 2.9.0 | Apache-2.0 |
| `@vercel/cli-config` | 0.3.1 | Apache-2.0 |
| `@vercel/cli-exec` | 1.0.1 | Apache-2.0 |
| `@vercel/oidc` | 3.8.10 | Apache-2.0 |
| `ansi-regex` | 6.5.0 | MIT |
| `ansi-styles` | 6.2.3 | MIT |
| `async-retry` | 1.3.3 | MIT |
| `base64-js` | 0.0.8 | MIT |
| `base64-js` | 1.5.1 | MIT |
| `bowser` | 2.15.0 | MIT |
| `brotli` | 1.3.3 | MIT |
| `cliui` | 9.0.1 | ISC |
| `clone` | 2.1.2 | MIT |
| `cross-spawn` | 7.0.6 | MIT |
| `dejavu-fonts-ttf` | 2.37.3 | Bitstream Vera / Arev font licence (see §4) |
| `dfa` | 1.2.0 | MIT |
| `emoji-regex` | 10.6.0 | MIT |
| `escalade` | 3.2.0 | MIT |
| `execa` | 5.1.1 | MIT |
| `fast-deep-equal` | 3.1.3 | MIT |
| `fflate` | 0.8.3 | MIT |
| `fontkit` | 2.0.4 | MIT |
| `get-caller-file` | 2.0.5 | ISC |
| `get-east-asian-width` | 1.7.0 | MIT |
| `get-stream` | 6.0.1 | MIT |
| `human-signals` | 2.1.0 | Apache-2.0 |
| `iceberg-js` | 0.8.1 | MIT |
| `is-buffer` | 2.0.5 | MIT |
| `is-node-process` | 1.2.0 | MIT |
| `is-stream` | 2.0.1 | MIT |
| `isexe` | 2.0.0 | ISC |
| `jiti` | 2.7.0 | MIT |
| `jose` | 5.10.0 | MIT |
| `linebreak` | 1.1.0 | MIT |
| `merge-stream` | 2.0.0 | MIT |
| `mimic-fn` | 2.1.0 | MIT |
| `npm-run-path` | 4.0.1 | MIT |
| `onetime` | 5.1.2 | MIT |
| `os-paths` | 4.4.0 | MIT |
| `pako` | 0.2.9 | MIT |
| `path-key` | 3.1.1 | MIT |
| `pdfkit` | 0.20.2 | MIT |
| `pg` | 8.23.1 | MIT |
| `pg-cloudflare` | 1.4.1 | MIT |
| `pg-connection-string` | 2.14.1 | MIT |
| `pg-int8` | 1.0.1 | ISC |
| `pg-pool` | 3.14.0 | MIT |
| `pg-protocol` | 1.16.1 | MIT |
| `pg-types` | 2.2.0 | MIT |
| `pgpass` | 1.0.5 | MIT |
| `png-js` | 2.0.0 | MIT (LICENSE file in the package; no licence field in package.json) |
| `postgres-array` | 2.0.0 | MIT |
| `postgres-bytea` | 1.0.1 | MIT |
| `postgres-date` | 1.0.7 | MIT |
| `postgres-interval` | 1.2.0 | MIT |
| `qrcode-generator` | 1.4.4 | MIT |
| `restructure` | 3.0.2 | MIT |
| `retry` | 0.13.1 | MIT |
| `shebang-command` | 2.0.0 | MIT |
| `shebang-regex` | 3.0.0 | MIT |
| `signal-exit` | 3.0.7 | ISC |
| `split2` | 4.2.0 | ISC |
| `string-width` | 7.2.0 | MIT |
| `string-width` | 7.2.0 | MIT |
| `string-width` | 8.3.0 | MIT |
| `strip-ansi` | 7.2.0 | MIT |
| `strip-final-newline` | 2.0.0 | MIT |
| `throttleit` | 2.1.0 | MIT |
| `tiny-inflate` | 1.0.3 | MIT |
| `tslib` | 2.8.1 | 0BSD |
| `undici` | 6.29.1 | MIT |
| `unicode-properties` | 1.4.1 | MIT |
| `unicode-trie` | 2.0.0 | MIT |
| `which` | 2.0.2 | ISC |
| `wrap-ansi` | 9.0.2 | MIT |
| `xdg-app-paths` | 5.5.1 | MIT |
| `xdg-portable` | 7.3.0 | MIT |
| `xtend` | 4.0.2 | MIT |
| `y18n` | 5.0.8 | ISC |
| `yargs` | 18.2.0 | MIT |
| `yargs-parser` | 22.0.0 | ISC |
| `zod` | 4.1.11 | MIT |
| `zod` | 4.6.7 | MIT |

The MIT, ISC, 0BSD and Apache-2.0 licence texts and copyright notices are in each package's `LICENSE` file under
`node_modules/` after `npm install`; Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0 .

## 4. DejaVu fonts licence

```
Fonts are (c) Bitstream (see below). DejaVu changes are in public domain.
Glyphs imported from Arev fonts are (c) Tavmjong Bah (see below)


Bitstream Vera Fonts Copyright
------------------------------

Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is
a trademark of Bitstream, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of the fonts accompanying this license ("Fonts") and associated
documentation files (the "Font Software"), to reproduce and distribute the
Font Software, including without limitation the rights to use, copy, merge,
publish, distribute, and/or sell copies of the Font Software, and to permit
persons to whom the Font Software is furnished to do so, subject to the
following conditions:

The above copyright and trademark notices and this permission notice shall
be included in all copies of one or more of the Font Software typefaces.

The Font Software may be modified, altered, or added to, and in particular
the designs of glyphs or characters in the Fonts may be modified and
additional glyphs or characters may be added to the Fonts, only if the fonts
are renamed to names not containing either the words "Bitstream" or the word
"Vera".

This License becomes null and void to the extent applicable to Fonts or Font
Software that has been modified and is distributed under the "Bitstream
Vera" names.

The Font Software may be sold as part of a larger software package but no
copy of one or more of the Font Software typefaces may be sold by itself.

THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT,
TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL BITSTREAM OR THE GNOME
FOUNDATION BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING
ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF
THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE
FONT SOFTWARE.

Except as contained in this notice, the names of Gnome, the Gnome
Foundation, and Bitstream Inc., shall not be used in advertising or
otherwise to promote the sale, use or other dealings in this Font Software
without prior written authorization from the Gnome Foundation or Bitstream
Inc., respectively. For further information, contact: fonts at gnome dot
org.

Arev Fonts Copyright
------------------------------

Copyright (c) 2006 by Tavmjong Bah. All Rights Reserved.

Permission is hereby granted, free of charge, to any person obtaining
a copy of the fonts accompanying this license ("Fonts") and
associated documentation files (the "Font Software"), to reproduce
and distribute the modifications to the Bitstream Vera Font Software,
including without limitation the rights to use, copy, merge, publish,
distribute, and/or sell copies of the Font Software, and to permit
persons to whom the Font Software is furnished to do so, subject to
the following conditions:

The above copyright and trademark notices and this permission notice
shall be included in all copies of one or more of the Font Software
typefaces.

The Font Software may be modified, altered, or added to, and in
particular the designs of glyphs or characters in the Fonts may be
modified and additional glyphs or characters may be added to the
Fonts, only if the fonts are renamed to names not containing either
the words "Tavmjong Bah" or the word "Arev".

This License becomes null and void to the extent applicable to Fonts
or Font Software that has been modified and is distributed under the 
"Tavmjong Bah Arev" names.

The Font Software may be sold as part of a larger software package but
no copy of one or more of the Font Software typefaces may be sold by
itself.

THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL
TAVMJONG BAH BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

Except as contained in this notice, the name of Tavmjong Bah shall not
be used in advertising or otherwise to promote the sale, use or other
dealings in this Font Software without prior written authorization
from Tavmjong Bah. For further information, contact: tavmjong @ free
. fr.

TeX Gyre DJV Math
-----------------
Fonts are (c) Bitstream (see below). DejaVu changes are in public domain.

Math extensions done by B. Jackowski, P. Strzelczyk and P. Pianowski
(on behalf of TeX users groups) are in public domain.

Letters imported from Euler Fraktur from AMSfonts are (c) American
Mathematical Society (see below).
Bitstream Vera Fonts Copyright
Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera
is a trademark of Bitstream, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of the fonts accompanying this license (“Fonts”) and associated
documentation
files (the “Font Software”), to reproduce and distribute the Font Software,
including without limitation the rights to use, copy, merge, publish,
distribute,
and/or sell copies of the Font Software, and to permit persons  to whom
the Font Software is furnished to do so, subject to the following
conditions:

The above copyright and trademark notices and this permission notice
shall be
included in all copies of one or more of the Font Software typefaces.

The Font Software may be modified, altered, or added to, and in particular
the designs of glyphs or characters in the Fonts may be modified and
additional
glyphs or characters may be added to the Fonts, only if the fonts are
renamed
to names not containing either the words “Bitstream” or the word “Vera”.

This License becomes null and void to the extent applicable to Fonts or
Font Software
that has been modified and is distributed under the “Bitstream Vera”
names.

The Font Software may be sold as part of a larger software package but
no copy
of one or more of the Font Software typefaces may be sold by itself.

THE FONT SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS
OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT,
TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL BITSTREAM OR THE GNOME
FOUNDATION
BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL,
SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN
ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR
INABILITY TO USE
THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.
Except as contained in this notice, the names of GNOME, the GNOME
Foundation,
and Bitstream Inc., shall not be used in advertising or otherwise to promote
the sale, use or other dealings in this Font Software without prior written
authorization from the GNOME Foundation or Bitstream Inc., respectively.
For further information, contact: fonts at gnome dot org.

AMSFonts (v. 2.2) copyright

The PostScript Type 1 implementation of the AMSFonts produced by and
previously distributed by Blue Sky Research and Y&Y, Inc. are now freely
available for general use. This has been accomplished through the
cooperation
of a consortium of scientific publishers with Blue Sky Research and Y&Y.
Members of this consortium include:

Elsevier Science IBM Corporation Society for Industrial and Applied
Mathematics (SIAM) Springer-Verlag American Mathematical Society (AMS)

In order to assure the authenticity of these fonts, copyright will be
held by
the American Mathematical Society. This is not meant to restrict in any way
the legitimate use of the fonts, such as (but not limited to) electronic
distribution of documents containing these fonts, inclusion of these fonts
into other public domain or commercial font collections or computer
applications, use of the outline data to create derivative fonts and/or
faces, etc. However, the AMS does require that the AMS copyright notice be
removed from any derivative versions of the fonts which have been altered in
any way. In addition, to ensure the fidelity of TeX documents using Computer
Modern fonts, Professor Donald Knuth, creator of the Computer Modern faces,
has requested that any alterations which yield different font metrics be
given a different name.

$Id$
```
