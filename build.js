/* Build simples — copia os arquivos pra _site/ */
const fs = require('fs');
const path = require('path');

const src = __dirname;
const dst = path.join(src, '_site');

if (fs.existsSync(dst)) fs.rmSync(dst, { recursive: true });
fs.mkdirSync(dst, { recursive: true });

const arquivos = ['index.html', 'styles.css', 'app.js', 'dados.js'];
arquivos.forEach(f => {
  fs.copyFileSync(path.join(src, f), path.join(dst, f));
});

console.log('Build OK: ' + arquivos.join(', '));
