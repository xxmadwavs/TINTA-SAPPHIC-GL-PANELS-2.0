/* Guarda las portadas de manga_data.json en la carpeta portadas/, reducidas, y cambia su dirección en el JSON.
   Se puede ejecutar las veces que haga falta: solo descarga las que siguen apuntando a otra web.
   La dirección original queda en «imagen_origen» y antes de tocar el JSON se guarda manga_data.copia.json. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createRequire } = require('module');
const sharp = createRequire(path.resolve(process.argv[2] || __dirname, 'x.js'))('sharp');

const JSON_F = path.join(__dirname, 'manga_data.json'), COPIA = path.join(__dirname, 'manga_data.copia.json'), DIR = path.join(__dirname, 'portadas');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

async function baja(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('respuesta ' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  return sharp(b).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(); // si no es una imagen, falla aquí
}

(async () => {
  const texto = fs.readFileSync(JSON_F, 'utf8'), datos = JSON.parse(texto.replace(/^\uFEFF/, ''));
  const cola = datos.filter(e => /^https?:/i.test(e.imagen || '')), total = cola.length, fallos = [];
  if (!total) { console.log('Todas las portadas estan ya guardadas.'); return; }
  fs.mkdirSync(DIR, { recursive: true });
  let hechas = 0, bien = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (cola.length) {
      const e = cola.shift();
      if (/^https?:\/\/([a-z0-9-]+\.)*mangadex\.org\//i.test(e.imagen)) fallos.push([e.titulo, 'MangaDex no deja descargarla']);
      else try {
        const img = await baja(e.imagen);
        const nombre = String(e.id).replace(/[^\w-]/g, '_') + '-' + crypto.createHash('sha1').update(e.imagen).digest('hex').slice(0, 6) + '.webp';
        fs.writeFileSync(path.join(DIR, nombre), img);
        e.imagen_origen = e.imagen; e.imagen = 'portadas/' + nombre; bien++;
      } catch (err) { fallos.push([e.titulo, err.name === 'TimeoutError' ? 'la web no responde' : err.message]); }
      process.stdout.write(`\r  ${++hechas} de ${total}   `);
    }
  }));
  if (bien) {
    fs.writeFileSync(COPIA, texto);
    fs.writeFileSync(JSON_F, JSON.stringify(datos, null, 2));
  }
  console.log(`\n\nGuardadas: ${bien}. No se han podido guardar: ${fallos.length}.`);
  fallos.forEach(([t, m]) => console.log(`  - ${t} (${m})`));
  if (bien) console.log('\nSube a GitHub la carpeta portadas y el manga_data.json nuevo.');
})().catch(err => { console.error('\nNo se ha podido terminar: ' + err.message); process.exitCode = 1; });
