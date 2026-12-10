# Font files of the PDF report (step 0.8.4.2)

The PDF report (`lib/pdf/`) embeds fixed-weight TrueType fonts; the site's own Fraunces and Figtree are
variable web fonts, which a PDF cannot use. The files live in `public/pdf-fonts/`, are served from this
site only and are loaded only when the download pop-up's PDF part is used (`components/pdf-maker.ts`).
pdfkit embeds only the letters a report uses.

All are under the **SIL Open Font License 1.1**; each family's licence text is beside the files
(`OFL-Fraunces.txt`, `OFL-Figtree.txt`, `OFL-NotoSerif-<script>.txt`). Do not edit or rename the files
(the OFL's Reserved Font Name rule); replace them only with files from the same sources, and update the
checksums below (`lib/pdf/fonts.test.ts` checks them).

| File | Use | Source | Bytes | SHA-256 |
|---|---|---|---|---|
| `Figtree-Medium.ttf` | Chart labels | github.com/erikdkennedy/figtree, fonts/ttf (032dfa7) | 57316 | `358a4de79ae6c3fd7c6a54fcd778c1101ba376af75b8463e715df6988387bc19` |
| `Figtree-Regular.ttf` | Body text | github.com/erikdkennedy/figtree, fonts/ttf (032dfa7) | 57504 | `448d74e778cc9774db27bd86cf451bba982b2e4dc348f610390eb6e3439cf6ca` |
| `Figtree-SemiBold.ttf` | Titles, labels | github.com/erikdkennedy/figtree, fonts/ttf (032dfa7) | 57584 | `35fc4508d627f8402a7d5ae91d842d1adb36846eea902c0a849642afecd0ac74` |
| `Fraunces9pt-Regular.ttf` | Headings, nutshells, watermark | github.com/undercasetype/Fraunces, fonts/ttf (7ccdec3) | 105416 | `54f7ec6290e8ddb967e1ebddd2cadb706d6b448254e3489c04f2bcd265db5fa2` |
| `NotoSerifBengali-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifBengali/hinted/ttf (bb18330) | 324020 | `c1743dce480147e4563e479ddc31d5ff6544372437428622a54c7c867c50f55b` |
| `NotoSerifDevanagari-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifDevanagari/hinted/ttf (bb18330) | 280180 | `e272d11d271c61a8d5d0f65764fd368ae53b9f9dabcce244a8941aa8f32ccc70` |
| `NotoSerifKannada-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifKannada/hinted/ttf (bb18330) | 194376 | `95a78c95359dc59b9ec56bdc5bdf8a9642394d2ef87ded945fb3885893b3eac6` |
| `NotoSerifMalayalam-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifMalayalam/hinted/ttf (bb18330) | 111872 | `45c34ac8c169a37a4fbb5b8fbf507def328bbf36180b08095726d460d577ec1d` |
| `NotoSerifTamil-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifTamil/hinted/ttf (bb18330) | 79476 | `8a8cb015a3afec2998e01aabcb42fb365994132d95dbc2150208b4fefd8dc2e4` |
| `NotoSerifTelugu-Regular.ttf` | Names in this script only | github.com/notofonts/notofonts.github.io, fonts/NotoSerifTelugu/hinted/ttf (bb18330) | 311724 | `2b376e0351fb140f2edad9c54e8977f4f1effc4fe72443e152b3f6ad392c6f5f` |
