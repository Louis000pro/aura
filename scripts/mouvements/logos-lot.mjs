// Applique mouvements-src/<guide>-logos/corrections.json : une pose retouchée par entrée, en WebP,
// dans le même dossier. Les générations d'origine (mouvements-src/<guide>/) ne sont jamais modifiées.
// usage : node scripts/mouvements/logos-lot.mjs sasha
import fs from 'fs'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const guide=process.argv[2]||'sasha';
const racine=fileURLToPath(new URL('../../', import.meta.url));
const dossier=racine+'mouvements-src/'+guide+'-logos/';
const c=JSON.parse(fs.readFileSync(dossier+'corrections.json','utf8'));
for(const [pose,jobs] of Object.entries(c)){
  const src=racine+'mouvements-src/'+guide+'/'+pose+'.webp', dst=dossier+pose+'.webp';
  execFileSync('node',[fileURLToPath(new URL('logos-orienter.mjs', import.meta.url)),src,dst,JSON.stringify(jobs)],{stdio:'inherit'});
}
console.log(Object.keys(c).length+' poses retouchées dans '+dossier);
