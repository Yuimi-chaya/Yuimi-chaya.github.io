export function start(root,signal,record) {
  root.innerHTML=`<div class="night-shift"><section class="beat-track">
    <h2>凌晨两点的 CI</h2><output>音符落到光线时，按 D F J K 或点下方按键</output>
    <div class="lanes"></div>
    <div class="pads"></div>
    <button class="action">接管队列</button>
  </section></div>`;
  const lanes=root.querySelector(".lanes"), pads=root.querySelector(".pads"), status=root.querySelector("output"), start=root.querySelector(".action");
  let notes=[],frame,origin,combo,points,audio,running=false;
  const keys=["D","F","J","K"];
  const codes=["429","502","503","OOM"];
  function sound(lane) {
    if(!audio)return;
    const oscillator=audio.createOscillator(),gain=audio.createGain();
    oscillator.frequency.value=[329.63,392,493.88,587.33][lane];
    oscillator.connect(gain).connect(audio.destination);
    gain.gain.setValueAtTime(.09,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.22);
    oscillator.start();oscillator.stop(audio.currentTime+.23);
  }
  function hit(lane) {
    if(!running)return;
    const time=performance.now()-origin;
    const note=notes.find(item=>item.lane===lane&&!item.done&&Math.abs(time-item.time)<185);
    if(!note){combo=0;points=Math.max(0,points-.25);status.textContent="过早 · 重新找拍";return;}
    note.done=true;
    note.node.remove();
    const perfect=Math.abs(time-note.time)<82;
    points+=perfect?1:.7;
    sound(lane);
    status.textContent=(perfect?"PERFECT":"GOOD")+"　× "+(++combo);
    pads.children[lane].animate([{background:"#fff3ae"}, {background:"#414674"}],190);
  }
  keys.forEach((key,lane)=>{
    const pad=document.createElement("button");
    pad.textContent=key;
    pad.onpointerdown=()=>hit(lane);
    pad.onclick=event=>{if(!event.detail)hit(lane);};
    pads.append(pad);
  });
  window.addEventListener("keydown",event=>{
    const lane=keys.indexOf(event.key.toUpperCase());
    if(!event.repeat&&lane>=0&&!event.ctrlKey&&!event.metaKey) hit(lane);
  },{signal});
  function update(now){
    const time=now-origin;
    for(const note of notes){
      if(note.done)continue;
      const distance=note.time-time;
      if(distance>1600)continue;
      if(distance < -185){
        note.node.remove();note.done=true;combo=0;
        status.textContent="MISS · "+codes[note.lane];
      }else note.node.style.top=(90-distance/16)+"%";
    }
    if(time>notes.at(-1).time+450){
      const score=Math.round(points/notes.length*100);
      record(score);
      status.textContent=(score>=85?"构建成功！":score>=55?"带警告上线":"今晚继续加班")+"　同步率 "+score+"%";
      running=false;
      start.hidden=false;start.textContent="再来一次";start.focus();
    }else frame=requestAnimationFrame(update);
  }
  start.onclick=()=>{
    if(window.AudioContext)audio??=new AudioContext();
    audio?.resume();
    origin=performance.now();combo=points=0;running=true;
    start.hidden=true;status.textContent="120 BPM　/　准备";
    notes=[..."01232103022131020313203201230132"].map((digit,index)=>{
      const node=document.createElement("b"),lane=Number(digit);
      node.textContent=codes[lane];node.style.left=lane*25+1+"%";
      lanes.append(node);
      return {node,lane,time:2000+index*500};
    });
    frame=requestAnimationFrame(update);
  };
  start.focus();
  signal.addEventListener("abort",()=>{cancelAnimationFrame(frame);audio?.close();},{once:true});
}
