import {flightRange, maxMilestones, sampleTimeline} from './flight-timeline.js?v=36';
import {openingCues} from './opening-sequence.js?v=41';

export function mountFlightEditor(host, tuning, change) {
  host.innerHTML = `
    <legend>Orb flight</legend>
    <div class="flight-transport">
      <button type="button" class="flight-play">Play flight</button>
      <output class="flight-position"></output>
    </div>
    <canvas class="flight-plot" aria-hidden="true"></canvas>
    <input class="flight-scrub" type="range" min="0" max="100" step=".1" aria-label="Flight playhead">
    <div class="flight-legend"><span>Camera depth</span><span>Green mix</span></div>
    <label class="flight-choice">Milestone <select></select></label>
    <div class="flight-actions"><button type="button" class="flight-add">Add at playhead</button><button type="button" class="flight-remove">Remove</button></div>
    <div class="flight-fields">
      <label>Name<input class="flight-name" type="text" maxlength="32" autocomplete="off"></label>
    </div>
    <p class="flight-note"></p>`;
  const find = s => host.querySelector(s);
  const plot = find('canvas'), ctx = plot.getContext('2d');
  const scrub = find('.flight-scrub'), select = find('select'), name = find('.flight-name');
  const play = find('.flight-play'), add = find('.flight-add'), remove = find('.flight-remove');
  const position = find('.flight-position'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).get('still') === '1';
  let selected = 0, active = false, animation = 0, painting = 0;
  let percent = 0, range, cues;
  const fields = new Map();
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
  const staticView = () => still || reduced.matches;

  function frameRange() {
    cues = openingCues(innerHeight,tuning);
    range = flightRange(cues);
  }
  function seek(value) {
    if (staticView()) { percent=value; renderPosition(); return; }
    scrollTo({top:range.start+(range.end-range.start)*value/100,behavior:'instant'});
    renderPosition();
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    play.textContent = 'Play flight';
  }
  play.addEventListener('click', () => {
    if (animation) return stop();
    const from = percent >= 99.9 ? 0 : percent;
    const started = performance.now();
    play.textContent = 'Pause flight';
    const advance = now => {
      const at = Math.min(100,from+(now-started)/180);
      seek(at);
      if (at < 100) animation = requestAnimationFrame(advance);
      else stop();
    };
    animation = requestAnimationFrame(advance);
  });
  function interrupt(e) {
    if (animation && !host.closest('.home-tuner').contains(e.target)) stop();
  }
  for (const type of ['wheel','touchstart','pointerdown','keydown']) document.addEventListener(type,interrupt,{passive:true,capture:true});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('orbal:waitlist-change',stop);
  scrub.addEventListener('input', () => { stop(); seek(Number(scrub.value)); });

  function draw() {
    if (!active || !ctx || !plot.clientWidth) return;
    const scale = Math.min(2,devicePixelRatio);
    const w=plot.clientWidth, h=plot.clientHeight;
    if (plot.width!==Math.round(w*scale) || plot.height!==Math.round(h*scale)) {
      plot.width=Math.round(w*scale); plot.height=Math.round(h*scale);
    }
    ctx.setTransform(plot.width/w,0,0,plot.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    const x = at => 7+(w-14)*at/100, y = val => h-9-(h-20)*val;
    const palette = getComputedStyle(plot);
    const colour = name => palette.getPropertyValue('--' + name).trim();
    ctx.strokeStyle=colour('outline');ctx.lineWidth=.7;
    for(let i=0;i<=4;i++){
      ctx.beginPath();ctx.moveTo(x(i*25),5);ctx.lineTo(x(i*25),h-5);ctx.stroke();
      ctx.beginPath();ctx.moveTo(7,y(i/4));ctx.lineTo(w-7,y(i/4));ctx.stroke();
    }
    for(const [key,ink] of [['green','secondary'],['camera','primary']]) {
      ctx.setLineDash(key==='green' ? [5,3] : []);
      ctx.strokeStyle=colour(ink);ctx.lineWidth=1.8;ctx.beginPath();
      for(let i=0;i<=100;i++){
        const py=y(sampleTimeline(tuning.flight,i)[key]);
        if(i)ctx.lineTo(x(i),py);else ctx.moveTo(x(i),py);
      }
      ctx.stroke();
    }
    for(const [index,p] of tuning.flight.entries()){
      ctx.fillStyle=colour(index===selected?'primary':'placeholder');
      ctx.beginPath();ctx.arc(x(p.at),y(p.camera/100),index===selected?4:2.3,0,2*Math.PI);ctx.fill();
    }
    ctx.strokeStyle=colour('primary');ctx.lineWidth=1;ctx.beginPath();
    ctx.moveTo(x(percent),3);ctx.lineTo(x(percent),h-3);ctx.stroke();
  }

  function beatLabel(y) {
    const beats=[[cues.guide,'How it works'],[cues.pocket,'Pocket'],[cues.friends,'Plan nights out'],
      [cues.live,'Watch live sets'],[cues.music,'Hear new music'],[cues.exterior,'Meet orbal']];
    return beats.find(([start])=>y>=start)?.[1] ?? 'Hero';
  }
  function renderPosition() {
    if (!active) return;
    if (!staticView()) percent = clamp(100*(scrollY-range.start)/(range.end-range.start),0,100);
    scrub.value=percent;
    const label=beatLabel(scrollY)+' · '+Math.round(percent)+'%';
    position.textContent=staticView()?'Still preview · '+Math.round(percent)+'%':label;
    scrub.setAttribute('aria-valuetext',position.textContent);
    add.disabled = tuning.flight.length>=maxMilestones || tuning.flight.some(p=>p.at===Math.round(percent));
    draw();
  }
  function schedule() {
    if (!active || painting) return;
    painting=requestAnimationFrame(()=>{painting=0;renderPosition();});
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',()=>{frameRange();schedule();});
  new ResizeObserver(schedule).observe(plot);
  const plotAt = e => clamp(100*(e.clientX-plot.getBoundingClientRect().left-7)/(plot.clientWidth-14),0,100);
  plot.addEventListener('pointerdown',e=>{
    stop();
    const at=plotAt(e);
    const near=tuning.flight.findIndex(p=>Math.abs(p.at-at)*(plot.clientWidth-14)/100<=6);
    if(near>=0){selected=near;refresh();seek(tuning.flight[near].at);}
    else seek(at);
    plot.setPointerCapture(e.pointerId);
  });
  plot.addEventListener('pointermove',e=>{if(plot.hasPointerCapture(e.pointerId))seek(plotAt(e));});

  function commit(points, jump = true) {
    stop();
    change(points);
    refresh();
    if(jump)seek(tuning.flight[selected].at);
  }
  select.addEventListener('change',()=>{
    stop();selected=Number(select.value);refresh();seek(tuning.flight[selected].at);
  });
  add.addEventListener('click',()=>{
    const at=Math.round(percent), sample=sampleTimeline(tuning.flight,at);
    const points=[...tuning.flight];
    selected=points.findIndex(p=>p.at>at);
    if(selected<=0 || points[selected-1].at===at)return;
    points.splice(selected,0,{name:'New milestone',at,camera:Math.round(sample.camera*100),green:Math.round(sample.green*100)});
    commit(points);name.focus({preventScroll:true});name.select();
  });
  remove.addEventListener('click',()=>{
    if(selected===0 || selected===tuning.flight.length-1)return;
    const points=tuning.flight.filter((_,i)=>i!==selected);selected--;commit(points);
  });
  function edit(key,value) {
    commit(tuning.flight.map((p,i)=>i===selected?{...p,[key]:value}:p),key!=='name');
  }
  name.addEventListener('change',()=>{
    const value=name.value.trim();if(value)edit('name',value);else name.value=tuning.flight[selected].name;
  });
  for(const [key,label] of [['at','Scroll position'],['camera','Camera depth'],['green','Green mix']]) {
    const row=document.createElement('div');row.className='parameterizer-row';
    row.innerHTML=`<label for="flight-${key}">${label}</label><input id="flight-${key}" type="range" step="1"><span class="tuner-number"><input type="number" step="1" aria-label="${label}, exact percent"><span>%</span></span>`;
    find('.flight-fields').append(row);
    const [slider,exact]=row.querySelectorAll('input');
    fields.set(key,{slider,exact});
    slider.addEventListener('input',()=>edit(key,Number(slider.value)));
    exact.addEventListener('change',()=>{
      if(exact.value.trim() && Number.isFinite(exact.valueAsNumber))edit(key,clamp(Math.round(exact.valueAsNumber),+exact.min,+exact.max));
      else refresh();
    });
    exact.addEventListener('keydown',e=>{if(e.key==='Enter')exact.blur();});
  }
  function refresh() {
    frameRange();
    selected=clamp(selected,0,tuning.flight.length-1);
    const p=tuning.flight[selected];
    const options=tuning.flight.map((point,i)=>{
      const opt=document.createElement('option');opt.value=i;opt.textContent=point.at+'% · '+point.name;return opt;
    });
    select.replaceChildren(...options);select.value=selected;
    name.value=p.name;
    const endpoint=selected===0 || selected===tuning.flight.length-1;
    remove.disabled=endpoint;
    for(const [key,{slider,exact}] of fields){
      const time=key==='at';
      for(const input of [slider,exact]){
        input.disabled=time && endpoint;
        input.min=time && !endpoint?tuning.flight[selected-1].at+1:0;
        input.max=time && !endpoint?tuning.flight[selected+1].at-1:100;
        input.value=p[key];
      }
      slider.style.setProperty('--fill',clamp(100*(p[key]-Number(slider.min))/Math.max(1,slider.max-slider.min),0,100)+'%');
    }
    play.disabled=staticView();
    find('.flight-note').textContent=staticView()?'In still mode, scrub and edit the timeline with the page held in place.':'Scroll position runs from first light to the guide handset. Colour changes take effect inside the Orb.';
    renderPosition();
  }
  reduced.addEventListener('change',()=>{stop();refresh();});
  function setActive(on) { active=on;if(on)refresh();else stop(); }
  refresh();
  return {refresh,setActive};
}
