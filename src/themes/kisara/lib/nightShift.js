import { charts, compileChart, lineup } from "./liveCharts.js";

export function start(root, signal, record) {
  root.innerHTML = `<div class="night-shift">
    <section class="beat-track">
      <h2>贝隆市 · 落日巡演</h2>
      <output>选一首歌，跟着四位搭档打拍子</output>
      <div class="lanes"></div>
      <div class="pads"></div>
      <div class="setlist">
        <small>FUYUKAWA　/　LIVE CUT</small>
        <div></div>
        <p>触屏点角色，键盘按下方提示。长按至尾端，双击跟两拍，上滑或按 K 再按 ↑。</p>
      </div>
    </section>
    <button class="tool" hidden>重新选曲</button>
  </div>`;
  const find = selector => root.querySelector(selector);
  const lanes = find(".lanes"), pads = find(".pads"), status = find("output");
  const menu = find(".setlist"), picker = find(".setlist div"), reset = find(".tool");
  const music = new Audio();
  music.volume = 0;
  const reactions = [
    ["translateY(-20%)", "translateY(0) scaleY(.94)", "none"],
    ["scale(.9)", "scale(1.16)", "none"],
    ["rotate(-12deg)", "rotate(12deg)", "none"],
    ["translateY(-35%) rotate(12deg)", "translateY(-12%)", "none"]
  ];
  const pointers = new Map();
  const buttons = [];
  const best = title => "yuimi:live:v1:" + title;
  const suspend = active => window.dispatchEvent(new CustomEvent("yuimi:kisara-audio-suspension", {
    detail: {id:"bayron-live", active}
  }));
  let notes = [], frame, chart, points, combo, peak, running = false, attempt = 0;
  function list() {
    picker.replaceChildren();
    for (const song of charts) {
      let score = "—";
      try { score = localStorage.getItem(best(song.title)) ?? "—"; } catch {}
      const button = document.createElement("button");
      button.innerHTML = `<span>${song.title}</span><small>${song.level} · ${song.bpm} BPM</small><b>${score} %</b>`;
      button.onclick = () => play(song);
      picker.append(button);
    }
    menu.hidden = false;
    reset.hidden = true;
    picker.firstChild.focus();
  }
  function stop() {
    attempt++;
    running = false;
    cancelAnimationFrame(frame);
    pointers.clear();
    music.pause();
    suspend(false);
    lanes.replaceChildren();
    for (const button of buttons) button.classList.remove("armed");
  }
  function home(message) {
    stop();
    status.textContent = message;
    list();
  }
  reset.onclick = () => home("选择下一首");
  signal.addEventListener("abort", () => {
    stop();
    music.removeAttribute("src");
    music.load();
  }, {once:true});
  function judge(note, grade) {
    note.done = true;
    note.node.remove();
    note.second?.remove();
    const pad = buttons[note.lane];
    pad.classList.remove("armed");
    points += grade;
    combo = grade ? combo + 1 : 0;
    peak = Math.max(peak,combo);
    status.textContent = grade ? (grade === 1 ? "PERFECT" : "GOOD") + "　× " + combo : "MISS　·　" + lineup[note.lane][2];
    if (grade && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pad.querySelector("img").animate({transform:reactions[note.lane]},280);
    }
  }
  function input(lane, action, owner) {
    if (!running || music.paused || music.seeking) return;
    const now = music.currentTime*1000;
    const note = notes.find(item => !item.done && item.lane === lane);
    if (!note) return;
    if (note.owner != null) {
      if (lane===1 && action==="release" && owner===note.owner) judge(note,now>=note.end-95 ? note.grade : 0);
      if (lane===2 && action==="down") {
        const error = Math.abs(now-note.end);
        if (now-note.down>=75 && error<=140) judge(note,error<=85 ? note.grade : .7);
      }
      if (lane===3 && action==="up" && owner===note.owner && now-note.down<=300) judge(note,note.grade);
      return;
    }
    if(action!=="down")return;
    const error = Math.abs(now-note.time);
    if(error>150) {combo=0;points=Math.max(0,points-.2);status.textContent="节拍偏离";return;}
    note.grade = error<=75 ? 1 : .7;
    if(lane===0) return judge(note,note.grade);
    note.owner=owner;
    note.down=now;
    buttons[lane].classList.add("armed");
    if(lane===2) note.node.hidden=true;
  }
  lineup.forEach(([id,name,verb,key],lane)=>{
    const pad=document.createElement("button");
    pad.innerHTML=`<img src="/themes/kisara/assets/chibi/${id}.webp" alt="${name}"/><b>${verb}</b><small>${key}</small>`;
    pad.onpointerdown=event=>{
      pad.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId,event.clientY);
      input(lane,"down",event.pointerId);
    };
    pad.onpointermove=event=>{
      if(pointers.get(event.pointerId)-event.clientY>18)input(lane,"up",event.pointerId);
    };
    pad.onlostpointercapture=event=>{
      pointers.delete(event.pointerId);
      input(lane,"release",event.pointerId);
    };
    pads.append(pad);
    buttons.push(pad);
  });
  window.addEventListener("keydown",event=>{
    if(!running || event.repeat || event.ctrlKey || event.metaKey)return;
    if(event.code==="ArrowUp"){event.preventDefault();input(3,"up","key");return;}
    const lane=["KeyD","KeyF","KeyJ","KeyK"].indexOf(event.code);
    if(lane>=0)input(lane,"down","key");
  },{signal});
  window.addEventListener("keyup",event=>{
    if(event.code==="KeyF")input(1,"release","key");
  },{signal});
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden && menu.hidden)home("演出已中断，重新选曲即可开场");
  },{signal});
  function update(){
    if(!running)return;
    const now=music.currentTime*1000;
    const remaining=notes.at(-1).end+650-now;
    const volume=.75*Math.max(0,Math.min(1,(now-chart.offset+2400)/750,remaining/600));
    if(music.volume!==volume)music.volume=volume;
    for(const note of notes){
      if(note.done)continue;
      const distance=note.time-now;
      if(distance>1550)break;
      if(note.owner!=null){
        if(note.lane===1 && now>=note.end)judge(note,note.grade);
        else if(note.lane===2 && now>note.end+140 || note.lane===3 && now>note.down+300)judge(note,0);
      } else if(distance< -150)judge(note,0);
      if(note.done)continue;
      if(!note.node.isConnected)lanes.append(note.node);
      note.node.style.top=(88-distance/17)+"%";
      if(note.second){
        if(!note.second.isConnected)lanes.append(note.second);
        note.second.style.top=(88-(note.end-now)/17)+"%";
      }
    }
    if(remaining<=0){
      const score=Math.round(points/notes.length*100);
      record(score);
      try {
        const key=best(chart.title);
        localStorage.setItem(key,String(Math.max(score,Number(localStorage.getItem(key))||0)));
      } catch {}
      home((peak===notes.length?"FULL COMBO　":"") + score+"%　·　最高连击 "+peak+" / "+notes.length);
      return;
    }
    frame=requestAnimationFrame(update);
  }
  async function play(song) {
    stop();
    const token=attempt;
    chart=song;
    menu.hidden=true;
    reset.hidden=false;
    status.textContent="正在接入舞台…";
    points=combo=peak=0;
    notes=compileChart(chart).map(note=>{
      const node=document.createElement("b");
      node.dataset.lane=note.lane;
      node.textContent=lineup[note.lane][4];
      node.style.left=note.lane*25+2+"%";
      if(note.lane===1)node.style.height=(note.end-note.time)/17+"%";
      if(note.lane===2){
        node.textContent="1";
        note.second=node.cloneNode();
        note.second.textContent="2";
      }
      note.node=node;
      return note;
    });
    suspend(true);
    music.volume=0;
    music.src="/themes/fuyukawa-kagari/music/"+encodeURIComponent(chart.title)+".mp3";
    music.currentTime=(chart.offset-2400)/1000;
    try {
      await music.play();
      if(token!==attempt)return;
      running=true;
      status.textContent=song.title+"　/　"+song.bpm+" BPM";
      update();
    } catch(error) {
      if(token===attempt){ console.error(error);home("歌曲加载失败，请重新选择"); }
    }
  }
  music.onerror=()=>{if(menu.hidden)home("音频不可用，请重新选择");};
  list();
}
