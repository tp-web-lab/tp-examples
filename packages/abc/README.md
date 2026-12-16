# Recueils de musique ABC

L’exemple utilise `tp-restructuredtext-multi-pages`. Les sept pages et le sommaire sont dans `public/docs/`. Chaque page musicale propose un sélecteur, un viewer pour le morceau choisi et le téléchargement du recueil complet.

| Fichier dans public/docs/ | Contenu |
| --- | --- |
| miniatures.abc | 30 créations pour cet exemple, en cinq styles, sous CC0 1.0 |
| classiques.abc | 6 réductions pédagogiques de thèmes classiques |
| valses.abc | 30 entrées du [recueil de Nottingham](https://abc.sourceforge.net/NMD/nmd/waltzes.txt), avec leurs numéros d’origine |
| irlande.abc | Les 30 premières double jigs du [recueil O’Neill de 1907](https://www.norbeck.nu/abc/book/book.asp?book=2) |
| berceuses.abc | 30 berceuses de cinq régions du monde, dont quatre avec paroles sous la portée. Sources et crédits dans le fichier ABC et dans la page du recueil. |

Depuis tp-examples, lancer `pnpm dev:abc`. Pour vérifier les recueils, lancer `pnpm --filter @tp/example-abc test`. La distribution de `tp-components` doit inclure `tp-abc-music-viewer`.
