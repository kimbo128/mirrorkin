// Local luminance contrast for the display copy. Leave source pixels and
// verification crops intact. Use one brightness delta to preserve hue.
export function enhance(data, side) {
  const light = new Float32Array(side * side);
  for (let i=0; i<light.length; i++) {
    const p=i*4;
    light[i]=.213*data[p]+.715*data[p+1]+.072*data[p+2];
  }
  const radius=5, v=side*radius;
  for(let y=radius;y<side-radius;y++) {
    for(let i=y*side+radius;i<(y+1)*side-radius;i++) {
      const average=(light[i-v]+light[i+v]+light[i-radius]+light[i+radius])/4;
      const delta=light[i]-average;
      const boost=delta*.65/(1+Math.abs(delta)/24);
      const p=i*4;
      for(let j=p;j<p+3;j++) data[j]+=boost;
    }
  }
}
