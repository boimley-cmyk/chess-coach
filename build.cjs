// Assembles index.html from page.html, styles.css, pieces.cjs and the modules below.
// It also writes sw.js, the offline copy used by the installed app.
// Everything except sounds.js, network.js and ai.js is inlined, so no server routes are needed.
const fs=require('node:fs'),read=f=>fs.readFileSync(__dirname+'/'+f,'utf8'),{pieceCss}=require('./pieces.cjs');
const inline=(id,file)=>`<script data-module="${id}">\n${read(file).trim()}\n</script>`;
const scripts=['<script>\n'+read('core.js').trim()+'\n</script>','<script src="sounds.js"></script><script src="network.js"></script><script src="ai.js"></script>',
  inline('opening-coach','openings.js'),inline('game-hints','hints.js'),inline('game-review','game-review.js'),inline('coordinates','coordinates.js'),inline('endgame','endgame.js'),inline('review-experience','review-experience.js'),
  inline('insight','insight.js'),inline('teach','teach.js'),inline('puzzles','puzzles.js'),inline('life','life.js'),inline('cheer','cheer.js'),inline('piece-notes','piece-notes.js'),inline('app','app.js')];
const page=read('page.html').replace('/*STYLES*/',()=>pieceCss()+read('styles.css').trim()).replace('<!--SCRIPTS-->',()=>scripts.join('\n'));
// The version is a fingerprint of every file the game uses. The page and its offline copy both carry it, so the page can tell when it is old.
const crypto=require('node:crypto'),source=read('sw-source.js'),hash=crypto.createHash('sha256').update(source),files=eval(source.match(/const files=(\[[^\]]*\])/)[1]);
for(const file of files)hash.update(file==='./'?page:fs.readFileSync(__dirname+'/'+file));
const version=hash.digest('hex').slice(0,12);fs.writeFileSync(__dirname+'/index.html',page.replace("appVersion='__VERSION__'","appVersion='"+version+"'"));
// Each file's own fingerprint lets an update skip the ones that have not changed.
const prints=Object.fromEntries(files.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(__dirname+'/'+(file==='./'?'index.html':file))).digest('hex').slice(0,16)]));
fs.writeFileSync(__dirname+'/sw.js',source.replace('__VERSION__',version).replace('__PRINTS__',()=>JSON.stringify(prints)));
console.log('Built index.html and sw.js, version '+version);
