import { setupEuropeMap } from './eu-map.js';

const page = document.querySelector("tp-markup-single-page");
if (new URLSearchParams(location.search).has("blank")) page.setAttribute("src", "./docs/blank.html");
setupEuropeMap(page);
