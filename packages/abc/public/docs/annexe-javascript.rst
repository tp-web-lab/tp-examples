Annexe — Du recueil ABC à la partition
======================================

Insérer un recueil dans une page
--------------------------------

Chaque page musicale utilise directement le viewer. La directive reStructuredText suivante charge le recueil des berceuses, active le lecteur audio et le curseur de suivi.

.. code-block:: rst

   .. tp-abc-music-viewer::
      :src: ./berceuses.abc
      :play:
      :cursor:

Le viewer charge le fichier une fois et ouvre son texte complet dans l’éditeur. Il transmet cette source à sa partition, un composant ``tp-abc-music``. Celui-ci utilise ``abcjs.TuneBook`` pour identifier les morceaux. Quand le fichier en contient plusieurs, un sélecteur affiche leurs références ``X:`` et leurs titres ``T:``. Les options sont regroupées par le champ ``G:`` (région dans les berceuses), puis à défaut par ``R:`` (style) ou ``C:`` (compositeur). Changer de morceau met à jour la partition et sa lecture.

Afficher la partition en JavaScript
-----------------------------------

Pour afficher un recueil sans éditeur, on peut créer directement un ``tp-abc-music``. Cet exemple charge le fichier depuis la racine du site ABC et sélectionne la deuxième berceuse.

.. code-block:: javascript

   const partition = document.createElement("tp-abc-music");
   partition.setAttribute("src", "./docs/berceuses.abc");
   partition.setAttribute("play", "");
   partition.setAttribute("tune-id", "2");
   document.body.append(partition);

L’attribut ``tune-id`` fonctionne également sur le viewer. Il correspond à la référence ``X:`` du morceau, quel que soit son rang. Si on l’omet, la première partition s’affiche. Dans le viewer, **Maj + Entrée** applique les modifications apportées au texte du recueil. Le lien sous le viewer télécharge le fichier original.

Ajouter un morceau
------------------

Ajouter une entrée au fichier ABC avec une référence ``X:`` unique et un titre ``T:``. Pour les berceuses, inclure le pays d’origine dans le titre. Le sélecteur est construit à partir du recueil. Si le nombre de morceaux change, ajuster l’effectif attendu dans ``scripts/content.test.mjs``, puis lancer les tests depuis ``tp-examples``.

.. code-block:: sh

   pnpm --filter @tp/example-abc test
