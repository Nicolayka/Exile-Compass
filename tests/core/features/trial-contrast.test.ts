import { expect, it } from 'vitest';
import { trialContrast } from '../../../src/core/features/trial-contrast';

it('keeps a flat parchment flat without modifying the source', () => {
  const width=80,height=60,data=new Uint8ClampedArray(width*height*4);
  for(let i=0;i<data.length;i+=4)data.set([100,80,50,255],i);
  const before=new Uint8ClampedArray(data);
  const result=trialContrast({width,height,data});
  expect(Math.max(...result)-Math.min(...result)).toBeLessThan(0.001);
  expect(data).toEqual(before);
});

it('increases a weak local edge without turning brightness into extra color', () => {
  const width=80,height=60,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const light=50+x*.3+(x>=40?14:0);
    data.set([light,light,light,255],(y*width+x)*4);
  }
  const result=trialContrast({width,height,data});
  expect(result[30*width+41]!-result[30*width+38]!).toBeGreaterThan(20);
});
