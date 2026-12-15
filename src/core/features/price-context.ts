export function priceContext(amounts: readonly number[], trimOutliers = false) {
  const values = amounts.filter(n => Number.isFinite(n) && n >= 0).sort((a,b) => a-b);
  const q = (a: number[], p: number) => { if (!a.length) return null; const x=(a.length-1)*p, lo=Math.floor(x); return a[lo]!+(a[Math.ceil(x)]!-a[lo]!)*(x-lo); };
  const q1=q(values,.25), q3=q(values,.75), iqr=(q3??0)-(q1??0);
  // A small sample or equal quartiles is not enough to label prices as outliers.
  const filtered=trimOutliers && values.length>=8 && iqr>0 ? values.filter(v=>v>=(q1!-1.5*iqr)&&v<=(q3!+1.5*iqr)) : values;
  const min=filtered[0]??null,max=filtered.at(-1)??null;
  const bins=Array.from({length:5},(_,i)=>({from:min===null?0:min+(max!-min)*i/5,to:min===null?0:min+(max!-min)*(i+1)/5,count:0}));
  for(const v of filtered){const index=max===min?0:Math.min(4,Math.floor((v-min!)/(max!-min!)*5));bins[index]!.count++;}
  return {count:filtered.length,excluded:values.length-filtered.length,min,max,median:q(filtered,.5),q1:q(filtered,.25),q3:q(filtered,.75),bins};
}
