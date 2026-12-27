// Assembles index.html from page.html, styles.css, pieces.cjs and the modules below.
// Everything except sounds.js, network.js and ai.js is inlined, so no server routes are needed.
const fs=require('node:fs'),read=f=>fs.readFileSync(__dirname+'/'+f,'utf8'),{pieceCss}=require('./pieces.cjs');
const inline=(id,file)=>`<script data-module="${id}">\n${read(file).trim()}\n</script>`;
const scripts=['<script>\n'+read('core.js').trim()+'\n</script>','<script src="sounds.js"></script><script src="network.js"></script><script src="ai.js"></script>',
  inline('opening-coach','openings.js'),inline('game-hints','hints.js'),inline('game-review','game-review.js'),inline('coordinates','coordinates.js'),inline('endgame','endgame.js'),inline('review-experience','review-experience.js'),
  inline('insight','insight.js'),inline('puzzles','puzzles.js'),inline('app','app.js')];
fs.writeFileSync(__dirname+'/index.html',read('page.html').replace('/*STYLES*/',()=>pieceCss()+read('styles.css').trim()).replace('<!--SCRIPTS-->',()=>scripts.join('\n')));
console.log('Built index.html');
