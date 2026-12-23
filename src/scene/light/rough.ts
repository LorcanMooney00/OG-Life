export const rough = `
// How polished each spot is, and how strongly it reflects.
void polish(inout Surface s){
  s.rough = .8; s.gloss = .03;
  if (kind == LEATHER) { s.rough = .46 + .14 * (1. - s.height); s.gloss = .045; }
  else if (kind == PAPER) { s.rough = .95; s.gloss = .012; }
  else if (kind == EDGES) { s.rough = .9; s.gloss = .015; }
  else if (kind == WOOD) { s.rough = .42 + .25 * (1. - s.height); s.gloss = .04; }
  else if (kind == BRASS) s.rough = .4;
}
`
