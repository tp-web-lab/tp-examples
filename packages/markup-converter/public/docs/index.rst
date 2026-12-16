.. role:: show-code(tp-icon-button)
   :name: code
   :label: Show code
   :size: s
   :inert:
   :tp-empty: true

Convertisseur de balisage
=========================

Cet exemple permet de tester le composant ``<tp-markup-converter>`` sur le `chapitre 1 du livre Optique géométrique <http://127.0.0.1:4344/#/lois.html>`_ de Jimmy Roussel, adapté dans la collection ``@tp/tp-books``.

Comparez le rendu du chapitre original en HTML avec ses conversions en AsciiDoc, LaTeX, Markdown et reStructuredText.
Dans chaque onglet, le bouton « Show code » :show-code:`code` affiche le code source.

.. tp-markup-converter::
   :src: ./optique/lois-numbered.html
   :language: html

.. class:: credits

Adaptation TP Books du `cours de Jimmy Roussel <https://femto-physique.fr/optique/>`_, © 2024 Femto-physique · `CC BY-NC 4.0 <https://creativecommons.org/licenses/by-nc/4.0/deed.fr>`_
