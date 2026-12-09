import assert from 'node:assert/strict';
import test from 'node:test';
import {makeScrollMap} from '../dist/scene-map.js';
import {openingCues} from '../dist/opening-sequence.js';
import {defaultFlight,flightRange,readFlight,sampleTimeline} from '../dist/flight-timeline.js';
import {columns,rows,depths,threshold,lights,tile,handoffTile,sampleFlight} from '../dist/flight-lattice.js';
import {authoredValues,mergeValues,previewURL,exportSettings} from '../dist/tuning-values.js';
import settings from '../dist/settings-defaults.js';

test('camera and light continue across the interior and return to the lower-page green camera', () => {
  for (const height of [500,760,900,1227]) {
    const cues=openingCues(height,{...settings.opening,...settings.scroll});
    const map=makeScrollMap({height,cues,storyTop:0,discoverStage:{top:cues.guide,height},
      discoverBottom:cues.guide+3*height,liveStage:{top:16*height},closingTitle:18*height});
    const {start,end}=flightRange(cues);
    for(const p of [...defaultFlight,...defaultFlight.slice().reverse()]){
      const frame=map.frame(start+(end-start)*p.at/100);
      assert.ok(Math.abs(frame.camera-p.camera/100)<1e-8);
      assert.ok(Math.abs(frame.roomMix-p.green/100)<1e-8);
    }
    assert.ok(map.frame(cues.pocket).camera>map.frame(cues.friends).camera);
    assert.ok(map.frame(cues.pocket).roomMix>map.frame(cues.friends).roomMix);
    assert.equal(map.frame(end).guideHandoff,0);
    assert.equal(map.frame(cues.guide+cues.guideSpan).guideHandoff,1);
  }
});

test('steep ramps, holds and direction changes stay inside their bounding milestones',()=>{
  const points=readFlight([{name:'A',at:0,camera:2,green:0},{name:'B',at:3,camera:98,green:0},
    {name:'C',at:90,camera:98,green:87},{name:'D',at:100,camera:4,green:12}]);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    for(let j=0;j<=100;j++){
      const sample=sampleTimeline(points,a.at+(b.at-a.at)*j/100);
      for(const k of ['camera','green']){
        assert.ok(sample[k]*100>=Math.min(a[k],b[k])-1e-9 && sample[k]*100<=Math.max(a[k],b[k])+1e-9);
      }
    }
  }
});

test('all poses and lighting lanes address valid, independent atlas tiles',()=>{
  const indices=depths.flatMap((p,i)=>(i<threshold?[0]:lights.map((_,n)=>n)).map(l=>tile(i,l)));
  assert.equal(new Set(indices).size,indices.length);
  assert.equal(Math.max(...indices)+1,handoffTile);
  assert.ok(handoffTile<columns*rows);
  for(const camera of [0,.16,.68,.70,.765,.8,.94,1]) for(const mix of [0,.02,.5,.71,1]){
    const samples=sampleFlight(camera,mix);
    assert.ok(samples.size<=4);
    assert.ok(Math.abs([...samples.values()].reduce((s,n)=>s+n,0)-1)<1e-9);
    assert.ok([...samples.keys()].every(i=>indices.includes(i)));
  }
});

test('milestones round trip through exports and links, with backward compatible defaults',()=>{
  const base=authoredValues(settings);
  assert.deepEqual(base.flight,defaultFlight);
  const values={...base,flight:base.flight.map((p,i)=>i===2?{...p,name:'My approach',at:31}:p)};
  const exported=exportSettings(settings,values);
  assert.deepEqual(authoredValues(exported),values);
  const link=new URL(previewURL(new URL('https://example.com/'),values));
  assert.deepEqual(mergeValues(base,Object.fromEntries(link.searchParams)),values);
  delete exported.flight;
  assert.deepEqual(authoredValues(exported).flight,defaultFlight);
  for(const input of ['{}','bad',[],defaultFlight.slice(1),[defaultFlight[0],defaultFlight[0]],
    defaultFlight.map((p,i)=>i===1?{...p,green:Infinity}:p)]){
    assert.equal(readFlight(input),null);
    assert.deepEqual(mergeValues(base,{flight:input}).flight,defaultFlight);
  }
});
