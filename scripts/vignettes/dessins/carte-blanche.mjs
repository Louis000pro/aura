// Ingrédients du lot carte blanche, dessinés avec le kit Vaiiya.
import {M,dessiner,ell} from '../kit.mjs';
const I={};

I.chapelure=dessiner('chapelure',d=>{d.vol('M3 20H29Q28 30 16 30Q4 30 3 20Z',M.ceramique);d.vol(ell(16,20,13,5),M.beige);for(let i=0;i<36;i++){const x=5+(i*13%22),y=17+(i*5%7);d.vol(ell(x,y,.65,.4),i%2?M.kraft:M.creme);}});





I['abricot-frais']=dessiner('abricotfrais',d=>{d.vol(ell(12,17,10,11),M.orange);d.trait('M13 7Q8 17 13 27','#DB7423',.8);d.vol('M10 7Q9 2 12 2L13 7Z',M.boisFonce);d.vol(ell(23,22,8,8),M.ambre);d.vol(ell(23,21,6.5,6),M.orange);d.vol(ell(23,21,3,4),M.boisFonce);});
export default I;
