// Petits ustensiles de pâtisserie du lot festif.
import { M, dessiner, ell, capsule } from '../kit.mjs';
const U={};
U['billes-cuisson']=dessiner('billescuisson',d=>{
 d.vol('M3 17H29Q28 29 16 30Q4 29 3 17Z',M.ceramique);
 d.vol(ell(16,17,13,4),{hi:'#D9D1E7',mid:'#AAA0BB',lo:'#827591'});
 for(const [x,y] of [[8,15],[15,13],[23,15],[6,19],[13,18],[21,19],[17,23]])d.vol(ell(x,y,3.3,3),M.blancFroid);
});
export default U;
