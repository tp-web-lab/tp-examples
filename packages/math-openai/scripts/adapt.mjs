import {readFileSync,writeFileSync} from 'node:fs';
const docs=new URL('../public/docs/',import.meta.url);
let source=readFileSync(new URL('source/original.tex',docs),'utf8');
// Retain the original PDF preamble visibly instead of deleting its lines.
const printPrefixes = [
 String.raw`\newcommand{\DoNotLoadEpstopdf}`, String.raw`\usepackage[T1]{fontenc}`,
 String.raw`\usepackage{lmodern}`, String.raw`\usepackage[margin=1.08in]{geometry}`,
 String.raw`\usepackage{microtype}`, String.raw`\input{glyphtounicode`,
 String.raw`\pdf`, String.raw`\hypersetup`,
];
source=source.split('\n').map(line=>{
 if(printPrefixes.some(prefix=>line.startsWith(prefix)))return '% TP LaTeX: PDF-only; retained for comparison.\n% '+line;
 if(line.startsWith(String.raw`\usepackage[`) && line.endsWith('{hyperref}'))return '% TP LaTeX: PDF link styling is replaced by shared TP styles.\n% '+line+'\n'+String.raw`\usepackage{hyperref}`;
 return line;
}).join('\n');
writeFileSync(new URL('references.bib',docs),readFileSync(new URL('source/references.bib',docs)));
writeFileSync(new URL('main.tex',docs),'% Adapted from OpenAI, October 5, 2026. Apache-2.0.\n% Changes and source links: cover.tex. Original source: source/original.tex.\n'+source.trimEnd()+'\n');
console.log('Adapted complete paper with native amsplain declarations and references.bib.');
