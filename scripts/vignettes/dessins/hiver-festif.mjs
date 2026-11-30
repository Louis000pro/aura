// La bière des lots 5 et 6. Les légumes du lot festif sont redessinés dans retouches.mjs.
import { M, dessiner } from '../kit.mjs';
const I = {};
I.biere = dessiner('biere',d=>{
  d.vol('M23 11H26Q30 12 30 18Q30 25 24 25H23V22H25Q27 21 27 18Q27 14 24 14H23Z',M.verre);
  d.vol('M5 8H24L23 28Q14 32 6 28Z',M.ambre);
  for(const x of [9,15,20])d.trait('M'+x+' 13V26','#FFDE9B',0.8,0.7);
  d.vol('M4 10C1 5 5 2 9 4C11 0 17 1 18 4C23 1 29 6 25 10C20 12 8 12 4 10Z',M.blancFroid);
});
export default I;
