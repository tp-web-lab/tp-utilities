# Factorisation des bibliothèques TP

Audit du 19 décembre 2026 · Sources locales et distributions déjà compilées · Avant publication npm

## Navigation des présentations

Audit du 20 décembre 2026. Le composant `tp-markup-multi-slides` hérite du chargement des documents de `tp-markup-multi-pages`. Les variantes HTML, Markdown, AsciiDoc, reStructuredText et LaTeX fixent la langue et héritent de la navigation. Le moteur commun est utilisé par ces cinq variantes et par le lecteur multiformat.

| Responsabilité | Emplacement après extraction |
| --- | --- |
| Index et nombre de diapositives, groupes d’étapes, progression, limites, reprise au début de la diapositive | `@tp/tp-utilities/slides` |
| Choix du prochain déplacement, simulation pour les flèches et retour à la diapositive précédente entièrement révélée | `SlideNavigation.preview` et `SlideNavigation.move` |
| Lecture de `data-slide-step`, exclusion des notes, visibilité et `aria-hidden` | `TpMarkupMultiSlides` |
| Flèches, compteur, curseur, clavier, clic et menu contextuel hors des contrôles interactifs | `TpMarkupMultiSlides` |
| Mode manuel, minuterie, pause et reprise, synthèse vocale, signal `clic`, attente du rendu et nettoyage des écouteurs | `SlidePlayback` et son intégration au composant |
| Sommaire, URL, historique, récupération des sources, numérotation et rendu par langue | `TpMarkupMultiPages` et les lecteurs de documents |

Chaque présentation possède son propre curseur. Les étapes sont des entiers strictement positifs, triés et dédoublonnés. Un mouvement change un groupe ou indique la diapositive à charger. Le numéro de diapositive reste inchangé pendant la requête. Le lecteur confirme le changement avec `load` après réception du contenu. Un accès direct démarre sans groupe visible. Une navigation arrière entre sur la dernière étape. Un lecteur peut aussi charger une diapositive isolée.

Le noyau ne dépend ni du DOM ni d’un format de document. Il décrit la progression cumulative actuelle. Les plages de visibilité non cumulatives de Beamer demanderont une traduction spécifique dans le convertisseur. Aucune syntaxe Beamer n’est introduite à ce stade.

## Expressions

Mise à jour du 20 décembre 2026. Les quatre usages partagent la lecture des nombres, les parenthèses, les signes et les priorités opératoires dans `@tp/tp-utilities/expression`. Le parseur lit la totalité de la formule sans exécuter de JavaScript. Il ne requiert ni DOM ni dépendance externe.

| Usage | Contrat conservé | Traitement des erreurs |
| --- | --- | --- |
| Markdown | Arithmétique, chemins résolus par le moteur de modèles. Macros, conditions et boucles restent dans Markdown. | Une formule inconnue ou incomplète reste visible. Les suffixes invalides ne sont plus ignorés. |
| XY | Fonctions mathématiques, constantes PI et E, variables et puissance `**`. Ajout de `^` pour les puissances. | Une erreur de syntaxe laisse la courbe vide. Une singularité écarte uniquement le point concerné. |
| Optique GRIN | Variables x, y, n0, constantes pi et e, sept fonctions unaires. Le signe reste prioritaire sur `^`. | Validation des noms à la compilation et contrôle physique de l’indice dans le composant. |
| L-systèmes | Variables locales, modulo, comparaisons, opérateurs logiques et conversion des booléens en 0 ou 1 dans les successeurs. | Un nom inconnu est refusé même dans une branche inactive. Les paramètres doivent être finis. |

Le sous-chemin `xy-graph` réexporte son évaluateur historique. Une courbe est compilée une fois par échantillonnage. Les accès JavaScript implicites comme `Math.sin(x)` doivent être écrits `sin(x)`. Les constructions géométriques manipulent des objets et les interpréteurs disposent de leur propre langage. Ces usages restent indépendants.

## Décision proposée

Commencer par le générateur Lorem et son générateur pseudo-aléatoire. Le comportement est reproductible et la migration peut se faire indépendamment des navigateurs. En parallèle, vérifier les anciens modules Markdown de Components avant de déplacer du code. Pour le rendu dans le navigateur, donner la priorité à la reprise après erreur de chargement, puis à MathJax et Highlight.js.

Le paquet `@tp/tp-utilities` a 12 points d’entrée et aucune dépendance d’exécution déclarée. Conserver cette légèreté pour le texte, les jeux et le calcul. Un import de Lorem doit fonctionner dans Node sans DOM et sans charger de moteur graphique. Ajouter un sous-chemin ne suffit pas à isoler les dépendances installées par npm.

## Où placer chaque responsabilité

| Priorité | Sujet | Destination proposée | À conserver chez les consommateurs |
| --- | --- | --- | --- |
| 1 | Mulberry32 et Lorem | Fonction interne partagée avec L-system, entrée publique `/lorem` | Syntaxe, options par défaut publiques, limites et messages de chaque hôte |
| 1 | Markdown dupliqué | `tp-markdown` pour les extensions et le parseur | Mode restreint et assainissement de Components |
| 1 | Chargement des ressources | `/resources` pour les scripts et feuilles de style des moteurs | Choix des URL, fichiers locaux et politique de chargement |
| 2 | MathJax | `/mathjax` pour l’initialisation, l’attente et le rendu ciblé | Délimiteurs, transformation Docutils, équations LaTeX, accessibilité et styles |
| 2 | Highlight.js | `/highlight` pour le choix des blocs et l’application d’un moteur fourni | Grammaires, palettes, imports dynamiques et politiques de détection |
| 3 | Indentation et indices de mots croisés | `dedent` et fonctions pures de `/games/crossword` | Affichage et interactions |
| 3 | TikZ | Étudier un adaptateur partagé dans `tp-latex/tikz` ou un module voisin sans enregistrement automatique | Ressources TikZJax, cycle de vie et intégration du composant |
| 3 | Viewers | Extraire au besoin les contrôles d’exemples et la création de blocs de code | Grammaire des exemples, exécution des scripts, isolation et redimensionnement |
| À différer | Thèmes, attributs et expressions | Définir les contrats communs avant toute extraction | Héritage visuel des composants, syntaxe native et grammaire des expressions |

Ces noms sont des propositions. Éviter de publier une API générale `/random` pour un seul algorithme interne. Le regroupement des fonctions par responsabilité pourra évoluer sans imposer de nouveaux imports à tous les consommateurs.

## 1. Lorem et génération reproductible

Les trois générateurs TypeScript ont les mêmes valeurs par défaut pour les paragraphes, les mots et les phrases. Les quatre implémentations emploient Mulberry32. Le même algorithme est déjà présent dans `tp-utilities/src/l-system/l-system-expander.ts` (`mulberry32`). Aucun générateur Lorem équivalent n’a été identifié dans les sources LaTeX étudiées.

| Famille | Dictionnaire | Implémentation sous src |
| --- | ---: | --- |
| Components | 380 mots | `components/lorem-ipsum/generator.ts` |
| Markdown | 380 mots | `markdown/extensions/lorem-ipsum/index.ts` |
| AsciiDoc | 381 mots | `extensions/lorem-ipsum/lorem-ipsom.ts` |
| reStructuredText | 381 mots | `extensions/lorem.ts` avec directive Python |

Le mot `enivl` occupe l’indice 109 dans le dictionnaire AsciiDoc. Une fois retiré, le tableau obtenu correspond exactement à celui de Components. Changer la taille du dictionnaire change aussi le choix des autres mots pour une même graine.

### Comparaison expérimentale

120 cas par paire, avec six formes (`p`, `sentence`, `title`, `ol`, `ul`, `dl`), cinq graines (0, 1, 42, −1, 123456) et quatre triplets de paramètres (longueur, mots par phrase, phrases par paragraphe).

| Paramétrage | Longueur | Mots | Phrases |
| --- | --- | --- | --- |
| Fixe | 2 | 5 | 2 |
| Intervalles usuels | 3–5 | 4–16 | 3–6 |
| Bornes inversées | 3–1 | 6–2 | 3–1 |
| Zéro | 0 | 0 | 0 |

| Générateurs comparés | HTML identique | Après suppression des espaces entre balises |
| --- | ---: | ---: |
| Components et Markdown | 120/120 | 120/120 |
| AsciiDoc et reStructuredText | 120/120 | 120/120 |
| Components et AsciiDoc | 36/120 | 38/120 |
| Components et AsciiDoc avec le dictionnaire de Components en mémoire | 75/120 | 120/120 |

Les 45 écarts résiduels du dernier essai portent sur l’indentation des listes. Comparaison des fonctions de génération isolées avec les options résolues. Le code Python de la directive a tourné avec des substituts minimaux pour les objets Docutils. Cette expérience ne couvre ni les parseurs complets, ni Pyodide, ni le cache de double lecture Docutils.

**Migration compatible.** Définir un vocabulaire de base et une variante conservant le mot supplémentaire à son indice actuel. Préserver l’ordre des tirages et les deux conventions d’indentation. Garder les noms des deux profils internes. Laisser Python produire ses fragments avec le vocabulaire partagé et vérifier sa parité avec les mêmes cas. Conserver le plafond d’aperçu de 10 000 dans Components et le budget cumulé de 100 000 dans la directive Python. Définir séparément le comportement des valeurs invalides et des volumes extrêmes pour Markdown et AsciiDoc. Tester également les réécritures pondérées de L-system.

## 2. Deux implémentations de Markdown

40 des 61 groupes de corps de fonctions identiques touchent `tp-components/src/languages/markdown`. Ce dossier compte 17 fichiers TypeScript. Les doublons concernent notamment les références, les index, les inclusions, le sommaire et les attributs des blocs.

- `tp-components/src/utilities/markdown-source.ts` importe déjà le parseur de `tp-markdown`.
- `tp-components/src/utilities/safe-markdown.ts` utilise encore directement l’extension locale `languages/markdown/extensions/mathjax`, désactive le HTML et applique DOMPurify.
- `tp-components/vite.config.ts` traite les fichiers TypeScript de ce dossier comme des entrées. L’absence d’import direct ne démontre donc pas l’absence d’utilisateurs externes.
- `tp-components/scripts/build-markdown-renderer.mjs` produit aussi un bundle Node distinct.

Comparer l’extension locale à `tp-markdown/src/markdown/extensions/math/index.ts` sur les rôles, les formules en bloc, le HTML interdit et les fragments assainis. Rechercher les anciens chemins dans les pages, les imports dynamiques et les versions publiées. Prévoir des réexportations temporaires pour les chemins encore consommés. Les extensions Markdown restent de la responsabilité de Markdown.

## 3. MathJax et chargement

**Incident reproduit.** Dans le module compilé `tp-markdown/dist/markdown/renderers/math.js`, jsdom reçoit un élément avec `data-mathjax-tex`. Le premier rendu crée le script. Après émission simulée de l’événement `error`, le premier appel se termine avec un avertissement. Le second réutilise la même balise, sans nouveau chargement, et reste en attente au terme des 200 ms observées. Dans `src/markdown/renderers/math.ts`, `loadScriptOnce` rattache les écouteurs à la balise déjà en erreur.

**Contrat recommandé.** Partager une promesse par document et ressource compatible. Vérifier si le moteur existe déjà, attendre sa disponibilité réelle et invalider le cache après un échec. Retirer seulement les balises créées par le chargeur. Gérer explicitement une balise tierce déjà chargée sans moteur disponible. Ne pas confondre le registre de notification de `tp-utilities/src/tool-loading.ts`, commun aux aperçus de même origine, avec les moteurs propres à chaque fenêtre.

| Consommateur | Situation actuelle et contrainte |
| --- | --- |
| Markdown | `markdown/renderers/math.ts` convertit TeX en SVG et traite AsciiMath. Préserver le chargement à la demande et les options du document. |
| Components | `components/math/math.ts` importe le moteur Markdown et sérialise ses rendus. `components/prose-editor/standalone-runtimes.ts` embarque MathJax, les extensions et les fontes. Préserver l’utilisation hors ligne. |
| reStructuredText | `renderers/math.ts` prépare les nœuds Docutils puis importe le moteur Markdown. Seule référence à ce paquet trouvée dans ses sources d’exécution. Après migration, revoir aussi `vite.config.ts` et `package.json`. |
| AsciiDoc | `extensions/browser-assets/browser-assets.ts` produit des scripts pour le HTML autonome. Conserver les délimiteurs AsciiMath, les exclusions et les blocs STEM. |
| LaTeX | `tp-latex.ts` produit notamment des éléments `tp-math`. Préserver numéros, références et environnements. Éviter de lancer un second moteur sur le même contenu. |

Tester deux appels concurrents, deux documents dont une iframe, un moteur hôte existant, une panne suivie d’une réussite, une racine sans formule et deux rendus consécutifs. Vérifier les exports sans réseau, la lecture accessible et l’absence de double rendu.

## 4. Highlight.js et thèmes

- Markdown utilise `highlight.js/lib/common`, ajoute une grammaire RST et charge le moteur complet à la demande. Les palettes sont appliquées même aux blocs déjà colorés.
- AsciiDoc combine les scripts CDN du document autonome et un moteur modulaire dans `renderers/adocviewer.ts`. Un appel à `highlightAll()` y agit à l’échelle du document.
- Components utilise le moteur Markdown dans l’éditeur de tableaux. `utilities/latex-listings.ts` réutilise le moteur de la fenêtre ou charge un script par document. Il préserve les liens, les callouts et CodeMirror et invalide son cache après erreur.

Prévoir un moteur fourni par le consommateur, un traitement limité à la racine demandée et une convention compatible avec `data-highlighted` et `data-highlight-rendered`. Séparer la mise à jour des couleurs de la transformation du texte. Garder l’héritage des thèmes et de la couleur de marque dans `tp-components/src/utilities/iframe-color.ts`.

Tester les langages explicites, inconnus et absents, le RST, les blocs ignorés, les liens, les callouts, deux viewers voisins et un changement de thème à contenu constant. Contrôler le contraste en mode sombre et la conservation du texte copié.

## 5. Autres possibilités et limites

- **Code et jeux.** `dedent` est identique dans les deux fichiers `src/utilities/code.ts` de Components et Markdown. Vérifier tabulations, lignes vides et fins de ligne. Pour les mots croisés, partager `splitClueLabel` et `splitClueParts` dans le module de jeu existant. Les fonctions de rendu et de sélection restent locales.
- **TikZ.** `receive` et `fail` sont identiques dans `tp-components/src/components/tikz/tikz.ts` et `tp-latex/src/tp-tikz.ts`. Isoler la communication avec l’iframe en conservant la validation de la fenêtre émettrice, le délai, la reconnexion et le redimensionnement. Éviter le double enregistrement de `tp-tikz`.
- **Viewers.** Les quatre renderers `htmlviewer`, `mdviewer`, `adocviewer` et `rstviewer` ont des fonctions proches pour la sélection des exemples. Vérifier titres, réinitialisation et exemples imbriqués. Garder l’activation explicite des scripts séparée du chargement des bibliothèques.
- **Attributs.** La numérotation, les figures, médias, tableaux, guillemets et options de présentation sont déjà largement partagés. Réutiliser ces contrats. L’analyse des attributs Markdown, AsciiDoc, Docutils et LaTeX reste propre aux formats.
- **Expressions.** Étude et migration réalisées le 20 décembre 2026. Voir [le bilan des quatre usages](#expressions).

## 6. Distribution et ordre de migration

1. Ajouter des tests de référence à Utilities, qui dispose actuellement de scripts de compilation et de préparation du paquet, sans commande de test. Figer les cas Lorem et le comportement de L-system.
2. Introduire le noyau pur, migrer Components et Markdown, puis AsciiDoc et la directive Python. Maintenir les chemins d’import existants et la documentation TypeDoc.
3. Corriger la reprise après panne avec un test ciblé. Introduire le chargeur commun puis déplacer le moteur MathJax derrière les imports existants. Vérifier que RST peut se passer de Markdown.
4. Partager la coloration avec injection du moteur. Préserver les imports légers, le HTML autonome et les ressources locales. Retirer les anciennes copies seulement après comparaison.
5. Pour chaque lot, compiler et installer les archives locales dans un projet sans liens de workspace. Tester les imports ESM, les déclarations, les chemins publics, les pages sur CDN et les exports autonomes. Comparer avant et après le JavaScript initial, les ressources différées et les octets compressés par scénario.

**Point de publication.** AsciiDoc déclare Utilities en dépendance de développement. Vite externalise `@asciidoctor/core` et intègre actuellement le code Utilities utilisé. Aucun import résiduel vers Utilities n’a été relevé dans les fichiers JavaScript et déclarations AsciiDoc examinés. LaTeX conserve des imports d’exécution vers Utilities. RST conserve un import de type Utilities et un import dynamique Markdown. Vérifier de nouveau les archives après extraction. Un partage des sources peut encore produire plusieurs copies dans des bundles indépendants. Aucun gain de taille n’est revendiqué ici.

## 7. Périmètre et contrôles

| Dépôt | Révision | Fichiers étudiés | Tests ciblés réussis |
| --- | --- | ---: | ---: |
| tp-components | 24b7b698 | 576 | 23 |
| tp-markdown | c9abd6c | 79 | 33 |
| tp-asciidoc | c72dfb9 | 54 | 61 |
| tp-restructuredtext | 7a50baa | 9 | 14 |
| tp-latex | c10b8f3 | 28 | 17 |
| tp-utilities | a77bd77 | 67 | — |
| **Total** | | **813** | **148** |

Suites ciblées sous Vitest pour Components (Lorem, Math, listings, Markdown restreint), Markdown (formats, Lorem, coloration, maths et viewers), AsciiDoc (parseur, ressources et viewer), RST (chargement et options). Tests Node de LaTeX sur la distribution locale pour les équations, listings, environnements mathématiques et TikZ.

Analyse syntaxique TypeScript des fichiers JS et TS suivis sous `src`, hors déclarations TypeScript, fichiers de tests TypeScript et dossiers de tests. Comparaison des corps de fonctions à bloc à partir de 30 unités lexicales, en ignorant types, commentaires, espaces et points-virgules et en harmonisant les guillemets des chaînes. Les fonctions imbriquées sont comptées séparément. Les noms de variables restent significatifs. Une égalité syntaxique ne garantit ni le même contexte ni le même contrat. Les rapprochements supplémentaires résultent de la lecture des sources.

Les contrôles excluent une campagne complète dans les navigateurs, les tests globaux d’accessibilité, les mesures réseau et la publication. Le dossier `docs` de ce rapport est hors des fichiers prévus pour l’archive npm de Utilities.

## Annexe · Inventaire des 61 groupes

Repères relatifs au dossier `src` des révisions étudiées. C désigne Components, M Markdown, A AsciiDoc, R reStructuredText, L LaTeX et U Utilities. Les indices de ligne désignent les déclarations. Chaque groupe est classé une seule fois.

<details>
<summary>Autres rapprochements (21)</summary>

| Fonction | Unités | Emplacements |
| --- | ---: | --- |
| `dedent` | 213 | `C/utilities/code.ts#L81` · `M/utilities/code.ts#L12` |
| `receive` | 153 | `C/components/tikz/tikz.ts#L80` · `L/tp-tikz.ts#L11` |
| `readRange` | 126 | `C/components/lorem-ipsum/generator.ts#L228` · `M/markdown/extensions/lorem-ipsum/index.ts#L353` |
| `renderLorem` | 98 | `C/components/lorem-ipsum/generator.ts#L57` · `M/markdown/extensions/lorem-ipsum/index.ts#L163` |
| `renderDefinitionList` | 90 | `C/components/lorem-ipsum/generator.ts#L134` · `M/markdown/extensions/lorem-ipsum/index.ts#L248` |
| `createRandom`, `seeded` | 76 | `C/components/lorem-ipsum/generator.ts#L299` · `M/markdown/extensions/lorem-ipsum/index.ts#L427` · `A/extensions/lorem-ipsum/lorem-ipsom.ts#L240` |
| `fail` | 74 | `C/components/tikz/tikz.ts#L193` · `L/tp-tikz.ts#L51` |
| `anonyme` | 63 | `C/components/lorem-ipsum/generator.ts#L302` · `M/markdown/extensions/lorem-ipsum/index.ts#L430` · `A/extensions/lorem-ipsum/lorem-ipsom.ts#L242` |
| `renderList` | 62 | `C/components/lorem-ipsum/generator.ts#L111` · `M/markdown/extensions/lorem-ipsum/index.ts#L225` |
| `readInteger` | 60 | `C/components/lorem-ipsum/generator.ts#L254` · `M/markdown/extensions/lorem-ipsum/index.ts#L382` |
| `readOptionalInteger` | 59 | `C/components/lorem-ipsum/generator.ts#L277` · `M/markdown/extensions/lorem-ipsum/index.ts#L405` |
| `splitClueLabel` | 57 | `C/components/crossword/crossword.ts#L527` · `M/markdown/renderers/crossword.ts#L222` |
| `splitClueParts` | 57 | `C/components/crossword/crossword.ts#L556` · `M/markdown/renderers/crossword.ts#L236` |
| `anonyme` | 50 | `C/components/lorem-ipsum/generator.ts#L140` · `M/markdown/extensions/lorem-ipsum/index.ts#L254` |
| `createWords` | 43 | `C/components/lorem-ipsum/generator.ts#L192` · `M/markdown/extensions/lorem-ipsum/index.ts#L314` |
| `createCodeBlock` | 40 | `M/markdown/renderers/htmlviewer.ts#L349` · `M/markdown/renderers/mdviewer.ts#L1024` · `R/renderers/rstviewer.ts#L214` |
| `escapeHtml`, `escapeAttr` | 39 | `C/components/game-life/game-life.ts#L86` · `C/components/turtle/turtle.ts#L45` · `M/markdown/extensions/cryptarithm/index.ts#L19` · `U/game-life/game-life-svg.ts#L237` · `U/games/cryptarithm/cryptarithm-engine.ts#L520` |
| `createSentence` | 38 | `C/components/lorem-ipsum/generator.ts#L164` · `M/markdown/extensions/lorem-ipsum/index.ts#L278` |
| `readLoremType` | 34 | `C/components/lorem-ipsum/generator.ts#L206` · `M/markdown/extensions/lorem-ipsum/index.ts#L331` |
| `clampSpeed` | 33 | `C/components/turtle/turtle.ts#L204` · `M/markdown/renderers/turtle.ts#L195` |
| `createTitle` | 30 | `C/components/lorem-ipsum/generator.ts#L179` · `M/markdown/extensions/lorem-ipsum/index.ts#L296` |

</details>

<details>
<summary>Arborescence Markdown de Components (40)</summary>

| Fonction | Unités | Emplacements |
| --- | ---: | --- |
| `anonyme` | 194 | `C/languages/markdown/extensions/toc/index.ts#L145` · `M/markdown/extensions/toc/index.ts#L138` |
| `renderIndexLevel` | 169 | `C/languages/markdown/extensions/references/index.ts#L928` · `M/markdown/extensions/references/index.ts#L1321` |
| `anonyme` | 150 | `C/languages/markdown/extensions/references/index.ts#L480` · `M/markdown/extensions/references/index.ts#L795` |
| `readMapMeta` | 132 | `C/languages/markdown/extensions/map/index.ts#L226` · `M/markdown/extensions/map/index.ts#L184` |
| `renderNotesList` | 129 | `C/languages/markdown/extensions/references/index.ts#L830` · `M/markdown/extensions/references/index.ts#L1196` |
| `addIndexEntry` | 113 | `C/languages/markdown/extensions/references/index.ts#L894` · `M/markdown/extensions/references/index.ts#L1280` |
| `resolvePath` | 99 | `C/languages/markdown/extensions/include/index.ts#L105` · `C/languages/markdown/extensions/references/index.ts#L1109` · `M/markdown/extensions/references/index.ts#L1598` |
| `buildTocTree` | 96 | `C/languages/markdown/extensions/toc/index.ts#L270` · `M/markdown/extensions/toc/index.ts#L275` |
| `tpMarkdownInclude` | 87 | `C/languages/markdown/extensions/include/index.ts#L67` · `M/markdown/extensions/include/index.ts#L67` |
| `collectIndexTree` | 81 | `C/languages/markdown/extensions/references/index.ts#L873` · `M/markdown/extensions/references/index.ts#L1252` |
| `getReferencesState` | 80 | `C/languages/markdown/extensions/references/index.ts#L972` · `M/markdown/extensions/references/index.ts#L1383` |
| `parseFenceInfo` | 70 | `C/languages/markdown/extensions/music/index.ts#L182` · `M/markdown/extensions/example/index.ts#L195` · `M/markdown/extensions/handwriting/index.ts#L343` · `M/markdown/extensions/math/index.ts#L417` · `M/markdown/extensions/mdviewer/index.ts#L391` · `M/markdown/extensions/music/index.ts#L357` · `M/markdown/extensions/slide/index.ts#L391` · `M/markdown/extensions/speech-to-text/index.ts#L327` · `M/markdown/extensions/tabs/index.ts#L327` · `M/markdown/extensions/text-to-speech/index.ts#L344` · `M/markdown/extensions/typewriting/index.ts#L327` · `M/markdown/extensions/xy-plot/index.ts#L331` |
| `readBlockMeta` | 69 | `C/languages/markdown/extensions/references/index.ts#L1078` · `M/markdown/extensions/references/index.ts#L1553` |
| `renderInlinePlainText` | 57 | `C/languages/markdown/extensions/toc/index.ts#L312` · `M/markdown/extensions/toc/index.ts#L311` |
| `parseContainerFence` | 57 | `C/languages/markdown/extensions/web-component/index.ts#L288` · `M/markdown/extensions/web-component/index.ts#L425` |
| `readFrontMatterExtensionOptions` | 55 | `C/languages/markdown/markdown.ts#L62` · `M/markdown/engine/markdown.ts#L182` |
| `getFenceAttributes` | 54 | `C/languages/markdown/extensions/music/index.ts#L156` · `M/markdown/extensions/example/index.ts#L175` · `M/markdown/extensions/music/index.ts#L337` · `M/markdown/extensions/text-to-speech/index.ts#L324` |
| `getExtensionId` | 53 | `C/languages/markdown/markdown.ts#L90` · `M/markdown/engine/markdown.ts#L145` |
| `getLine` | 48 | `C/languages/markdown/extensions/map/index.ts#L280` · `C/languages/markdown/extensions/references/index.ts#L1102` · `M/markdown/extensions/map/index.ts#L217` · `M/markdown/extensions/references/index.ts#L1584` |
| `readOption` | 47 | `C/languages/markdown/extensions/music/index.ts#L209` · `M/markdown/extensions/map/index.ts#L231` · `M/markdown/extensions/music/index.ts#L386` |
| `renderMusicBlock` | 46 | `C/languages/markdown/extensions/music/index.ts#L122` · `M/markdown/extensions/music/index.ts#L300` |
| `getNoteLabel` | 46 | `C/languages/markdown/extensions/references/index.ts#L1019` · `M/markdown/extensions/references/index.ts#L1451` |
| `readIndexMeta` | 46 | `C/languages/markdown/extensions/references/index.ts#L1063` · `M/markdown/extensions/references/index.ts#L1532` |
| `getDefinition` | 45 | `C/languages/markdown/extensions/references/index.ts#L991` · `M/markdown/extensions/references/index.ts#L1409` |
| `slugify` | 40 | `C/components/toc/toc.ts#L514` · `C/languages/markdown/extensions/toc/index.ts#L429` · `M/markdown/extensions/toc/index.ts#L500` |
| `getMathSource` | 40 | `C/languages/markdown/extensions/mathjax/index.ts#L500` · `M/markdown/extensions/math/index.ts#L347` |
| `readReferenceKey` | 40 | `C/languages/markdown/extensions/references/index.ts#L1049` · `M/markdown/extensions/references/index.ts#L1512` |
| `slugify` | 40 | `C/languages/markdown/extensions/references/index.ts#L1146` · `M/markdown/extensions/references/index.ts#L1654` · `M/markdown/renderers/references.ts#L180` |
| `escapeHtml`, `escapeXml` | 39 | `C/components/asciidoc/asciidoc.ts#L86` · `C/components/crossword/crossword.ts#L575` · `C/components/diagram/diagram.ts#L27` · `C/components/graph-analog-circuit/graph-analog-circuit.ts#L108` · `C/components/graph-dfa/graph-dfa.ts#L35` · `C/components/graph-editor/graph-editor.ts#L279` · `C/components/graph-geometric-optics/graph-geometric-optics.ts#L178` · `C/components/graph-logical-circuit/graph-logical-circuit.ts#L86` · `C/components/graph-nfa/graph-nfa.ts#L45` · `C/components/graph-petri/graph-petri.ts#L46` · `C/components/graph-query-tree/graph-query-tree.ts#L60` · `C/components/graph-sequential-circuit/graph-sequential-circuit.ts#L54` · `C/components/markdown-multi-pages/markdown-multi-pages.ts#L159` · `C/components/markdown/markdown.ts#L60` · `C/components/markup-multi-pages/markup-multi-pages.ts#L156` · `C/components/markup-single-page/markup-single-page.ts#L88` · `C/components/markup-viewer/markup-viewer.ts#L52` · `C/components/prose-editor/prose-editor.ts#L1436` · `C/components/restructuredtext/restructuredtext.ts#L67` · `C/components/xy-plot/xy-plot.ts#L82` · `C/languages/markdown/extensions/references/index.ts#L1156` · `C/utilities/html-code.ts#L59` · `C/utilities/markdown-includes.ts#L9` · `M/markdown/extensions/handwriting/index.ts#L440` · `M/markdown/extensions/highlight/index.ts#L156` · `M/markdown/extensions/htmlviewer/index.ts#L291` · `M/markdown/extensions/l-system/index.ts#L229` · `M/markdown/extensions/mdviewer/index.ts#L453` · `M/markdown/extensions/page-nav/index.ts#L609` · `M/markdown/extensions/references/index.ts#L1670` · `M/markdown/extensions/speech-to-text/index.ts#L430` · `M/markdown/extensions/text-to-speech/index.ts#L441` · `M/markdown/extensions/typewriting/index.ts#L452` · `M/markdown/extensions/web-component/index.ts#L827` · `M/markdown/extensions/xy-plot/index.ts#L357` · `M/markdown/renderers/htmlviewer.ts#L840` · `M/markdown/renderers/l-system.ts#L244` · `M/markdown/renderers/turtle.ts#L132` · `U/l-system/l-system-svg.ts#L113` |
| `getDefinitionId` | 39 | `C/languages/markdown/extensions/references/index.ts#L1007` · `M/markdown/extensions/references/index.ts#L1432` |
| `normalizeMaxLevel` | 39 | `C/languages/markdown/extensions/section-numbering/index.ts#L208` · `M/markdown/extensions/section-numbering/index.ts#L239` |
| `anonyme` | 38 | `C/languages/markdown/extensions/include/index.ts#L76` · `M/markdown/extensions/include/index.ts#L76` |
| `anonyme` | 38 | `C/languages/markdown/extensions/references/index.ts#L539` · `M/markdown/extensions/references/index.ts#L872` |
| `getLastStackItem` | 35 | `C/languages/markdown/extensions/toc/index.ts#L334` · `M/markdown/extensions/toc/index.ts#L330` |
| `escapeButtonAttribute`, `escapeAttribute`, `escapeHtmlAttribute` | 32 | `C/components/button/button.ts#L58` · `C/components/html-viewer/html-viewer.ts#L105` · `C/components/icon-picker/icon-picker.ts#L89` · `C/languages/markdown/extensions/map/index.ts#L378` · `M/markdown/extensions/list-table/index.ts#L138` · `M/markdown/extensions/map/index.ts#L269` · `M/markdown/extensions/music/index.ts#L438` · `M/markdown/extensions/slide/index.ts#L452` · `A/nodes/web-component.ts#L400` |
| `escapeHtml`, `escapeTableHtml` | 32 | `C/components/html-viewer/html-viewer.ts#L113` · `C/components/lorem-ipsum/generator.ts#L330` · `C/components/table-editor/table-markup.ts#L102` · `C/languages/markdown/extensions/mathjax/index.ts#L576` · `C/languages/markdown/extensions/mermaid/index.ts#L125` · `C/languages/markdown/extensions/music/index.ts#L250` · `C/languages/markdown/extensions/section-numbering/index.ts#L224` · `C/languages/markdown/extensions/toc/index.ts#L445` · `M/markdown/extensions/diagram/index.ts#L129` · `M/markdown/extensions/example/index.ts#L267` · `M/markdown/extensions/expressions/index.ts#L821` · `M/markdown/extensions/formats/index.ts#L142` · `M/markdown/extensions/lists/index.ts#L240` · `M/markdown/extensions/lorem-ipsum/index.ts#L458` · `M/markdown/extensions/math/index.ts#L472` · `M/markdown/extensions/music/index.ts#L424` · `M/markdown/extensions/section-numbering/index.ts#L255` · `M/markdown/extensions/tabs/index.ts#L353` · `M/markdown/extensions/toc/index.ts#L516` · `A/extensions/lorem-ipsum/lorem-ipsom.ts#L257` · `U/xy-graph/xy-graph-renderer.ts#L76` |
| `normalizeQuotes` | 32 | `C/languages/markdown/extensions/map/index.ts#L210` · `M/markdown/extensions/map/index.ts#L170` |
| `mergeExtensionOptions` | 32 | `C/languages/markdown/markdown.ts#L39` · `M/markdown/engine/markdown.ts#L210` |
| `getDefinitionKind` | 30 | `C/languages/markdown/extensions/references/index.ts#L353` · `M/markdown/extensions/references/index.ts#L634` |
| `getInlineTokenType` | 30 | `C/languages/markdown/extensions/references/index.ts#L561` · `M/markdown/extensions/references/index.ts#L889` |

</details>
