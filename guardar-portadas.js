/* Guarda las portadas de manga_data.json en portadas/1, portadas/2…, reducidas, y cambia su dirección en el JSON.
   Se puede ejecutar las veces que haga falta: solo descarga las que siguen apuntando a otra web.
   Van en carpetas de 90 porque la web de GitHub solo admite subir 100 archivos de cada vez.
   La dirección original queda en «imagen_origen» y antes de tocar el JSON se guarda manga_data.copia.json. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createRequire } = require('module');
const sharp = createRequire(path.resolve(process.argv[2] || __dirname, 'x.js'))('sharp');

const JSON_F = path.join(__dirname, 'manga_data.json'), COPIA = path.join(__dirname, 'manga_data.copia.json'), POR_CARPETA = 90;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';

async function baja(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('respuesta ' + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  return sharp(b).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(); // si no es una imagen, falla aquí
}

(async () => {
  const texto = fs.readFileSync(JSON_F, 'utf8'), datos = JSON.parse(texto.replace(/^\uFEFF/, ''));
  const local = u => path.join(__dirname, u), fallos = [];
  let hechas = 0, bien = 0, movidas = 0, num = 1;
  // primera carpeta con sitio
  const sitio = nombre => {
    for (;; num++) {
      const d = path.join(__dirname, 'portadas', String(num));
      fs.mkdirSync(d, { recursive: true });
      if (fs.readdirSync(d).length < POR_CARPETA) return `portadas/${num}/${nombre}`;
    }
  };
  for (const e of datos) {
    if (!/^portadas\//.test(e.imagen || '')) continue;
    if (!fs.existsSync(local(e.imagen))) { if (e.imagen_origen) { e.imagen = e.imagen_origen; movidas++; } continue; } // falta el archivo: se vuelve a descargar
    if (/^portadas\/[^/]+$/.test(e.imagen)) { const a = sitio(path.basename(e.imagen)); fs.renameSync(local(e.imagen), local(a)); e.imagen = a; movidas++; } // guardada con la primera versión
  }
  const cola = datos.filter(e => /^https?:/i.test(e.imagen || '')), total = cola.length;
  if (!total && !movidas) { console.log('Todas las portadas estan ya guardadas.'); return; }
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (cola.length) {
      const e = cola.shift();
      if (/^https?:\/\/([a-z0-9-]+\.)*mangadex\.org\//i.test(e.imagen)) fallos.push([e.titulo, 'MangaDex no deja descargarla']);
      else try {
        const nombre = String(e.id).replace(/[^\w-]/g, '_') + '-' + crypto.createHash('sha1').update(e.imagen).digest('hex').slice(0, 6) + '.webp';
        const suelta = local('portadas/' + nombre); // ya descargada con la primera versión: solo se cambia de carpeta
        const img = fs.existsSync(suelta) ? null : await baja(e.imagen);
        const ruta = sitio(nombre);
        if (img) fs.writeFileSync(local(ruta), img); else fs.renameSync(suelta, local(ruta));
        e.imagen_origen = e.imagen; e.imagen = ruta; bien++;
      } catch (err) { fallos.push([e.titulo, err.name === 'TimeoutError' ? 'la web no responde' : err.message]); }
      process.stdout.write(`\r  ${++hechas} de ${total}   `);
    }
  }));
  if (bien || movidas) {
    fs.writeFileSync(COPIA, texto);
    fs.writeFileSync(JSON_F, JSON.stringify(datos, null, 2));
  }
  console.log(`\n\nGuardadas: ${bien}. No se han podido guardar: ${fallos.length}.`);
  fallos.forEach(([t, m]) => console.log(`  - ${t} (${m})`));
  if (bien || movidas) console.log(`
Ahora subelas a GitHub, SOLO a la web oficial (la 2.0 las toma de ahi):
  1. Abre https://github.com/xxmadwavs/TINTA-SAPPHIC-GL-PANELS/upload/main/portadas
  2. Arrastra UNA de las carpetas con numero que hay dentro de portadas (1, 2, 3...) y guarda.
  3. Repite con cada carpeta: GitHub solo admite 100 archivos cada vez.
  4. Sube el manga_data.json a las dos webs.`);
})().catch(err => { console.error('\nNo se ha podido terminar: ' + err.message); process.exitCode = 1; });
