Annexe — Du recueil ABC à la partition
======================================

Sur la page des berceuses, choisir un autre titre remplace la partition et son lecteur. Le fichier ABC est chargé une fois à l’ouverture de la page. Voici comment le JavaScript relie le document reStructuredText au viewer.

Insérer un recueil dans une page
--------------------------------

La page ``berceuses.rst`` indique quel recueil afficher avec la directive de l’extension Web Components. Le nom de la directive désigne l’élément personnalisé et l’option ``collection`` devient son attribut HTML.

.. code-block:: rst

   .. abc-recueil::
      :collection: berceuses

L’élément personnalisé ``abc-recueil`` a été construit spécifiquement pour cet exemple. Le module ``main.js`` l’enregistre avec ``customElements.define``. Lorsque ``tp-restructuredtext-multi-pages`` affiche la page, le navigateur appelle la méthode ``connectedCallback()`` de l’élément.

Lire le fichier et construire le menu
-------------------------------------

L’attribut ``collection`` désigne l’un des cinq recueils déclarés dans ``main.js``. Par exemple, pour ``berceuses``, le composant charge ``berceuses.abc`` à la racine du site. Si l’on quitte la page pendant le chargement, ``disconnectedCallback()`` annule la requête avec un ``AbortController``.

La fonction ``readBook()`` de ``book.js`` découpe le texte au début de chaque ligne ``X:``. Elle renvoie un objet par morceau. Le champ ABC ``X:`` donne la valeur de l’option du menu et ``T:`` son titre visible. Pour les berceuses, le pays d’origine fait partie du titre dans le fichier ABC. Le champ ``G:`` regroupe les titres par région. En son absence, le menu utilise le compositeur (``C:``) pour les classiques et le style (``R:``) pour les autres recueils.

Chaque objet conserve le texte ABC du morceau dans ``source``, avec ses notes, ses voix et ses éventuelles lignes de paroles ``w:``.

Afficher et jouer le morceau choisi
-----------------------------------

À l’ouverture de la page, puis à chaque événement ``change`` du sélecteur, ``main.js`` retrouve le morceau par son identifiant et installe le viewer dans la zone de partition.

.. code-block:: javascript

   const viewer = document.createElement("tp-abc-music-viewer");
   viewer.setAttribute("value", tune.source);
   viewer.setAttribute("play", "");
   viewer.setAttribute("cursor", "");
   stage.replaceChildren(viewer);

L’attribut ``play`` active les commandes de lecture et ``cursor`` le suivi des notes jouées. Changer de titre crée un nouveau viewer. Les modifications faites dans l’éditeur concernent la partition en cours. Le lien sous la partition télécharge le fichier ABC original du recueil complet.

Ajouter un morceau
------------------

Dans ``public/berceuses.abc``, ajouter une entrée avec un identifiant ``X:`` unique dans ce recueil, le titre et le pays dans ``T:``, puis la région dans ``G:``. Le menu est reconstruit à partir du fichier. Si le nombre de morceaux change, ajuster l’effectif attendu dans ``scripts/content.test.mjs``. Depuis ``tp-examples``, lancer les tests pour vérifier la lecture de chaque partition par abcjs.

.. code-block:: sh

   pnpm --filter @tp/example-abc test
