export const stages = [
  {
    title: "许个能跑的愿", hint: "站在星星方块下跳起来。粉色地刺会封号！", wish: "「请修好断桥」 → 生成了三条临时补丁。",
    floor: [[0,410,350],[880,390,280],[1250,320,180],[1500,390,300]],
    patches: [[405,350,120],[575,300,100],[730,330,100]],
    block: [218,262], spikes: [[991,390,63],[1570,390,63]], exit: [1720,390]
  },
  {
    title: "数组越界", hint: "出口在天上。问问右边的星星方块。", wish: "「帮我绕过边界」 → 往左走，负下标会通往数组末尾。",
    floor: [[0,415,330],[420,365,165],[650,315,195],[920,226,150],[1150,175,160],[1380,235,165],[1610,300,190]],
    block: [746,160], spikes: [[175,415,55],[1395,235,43]], exit: [975,226]
  },
  {
    title: "别把自己删了", hint: "黄灯需要一只猫一直踩住。你有两个自己吗？", wish: "「让昨天的我加班」 → 踩住黄灯，按 E 留下分身，再跑向发布门。",
    floor: [[0,410,350],[410,345,175],[640,295,210],[890,380,250],[1210,310,145],[1430,245,150],[1635,330,165]],
    block: [735,145], spikes: [[210,410,57],[979,380,60],[1485,245,42]], exit: [1740,330]
  }
];

export function createRun(index) {
  return {index, x:46, y:stages[index].floor[0][1]-38, vx:0, vy:0, ground:true, grace:.09, queue:0, wished:false, clone:false, warped:false, done:false, direction:1};
}

export function copyCat(run) {
  if (!run.wished || !run.onSwitch) return false;
  run.clone = true;
  return true;
}

export function advance(run, direction, dt) {
  const stage = stages[run.index];
  if (run.done) return;
  run.vx += Math.max(-1900*dt, Math.min(1900*dt, direction*300-run.vx));
  if (direction) run.direction = direction;
  run.grace = run.ground ? .09 : run.grace-dt;
  if (run.queue > 0 && run.grace > 0) {
    run.vy = -645;
    run.queue = run.grace = 0;
    run.ground = false;
  }
  run.queue -= dt;
  run.x += run.vx*dt;
  if (run.index === 1 && run.wished && run.x < 0) {
    Object.assign(run,{x:1750,y:262,vy:0,warped:true});
    return "warp";
  }
  run.x = Math.max(0,Math.min(run.index === 2 && !run.clone ? 1110 : 1766,run.x));
  const top = run.y;
  run.vy += 1600*dt;
  run.y += run.vy*dt;
  const overlaps = (left,width) => run.x+32>left && run.x+2<left+width;
  const [bx,by] = stage.block;
  if (top >= by+44 && run.y <= by+44 && overlaps(bx,44)) {
    run.vy = 80;
    run.y = by+44;
    if (!run.wished) {
      run.wished = true;
      return "wish";
    }
  }
  run.ground = false;
  const land = ([left,height,width]) => {
    if (top+38 <= height+.01 && run.y+38 >= height && run.vy >= 0 && overlaps(left,width)) {
      run.y = height-38;
      run.vy = 0;
      run.ground = true;
    }
  };
  stage.floor.forEach(land);
  if (run.wished) stage.patches?.forEach(land);
  land([bx,by,44]);
  run.onSwitch = run.index === 2 && run.ground && run.y===307 && overlaps(460,70);
  if (run.y>510 || stage.spikes.some(([left,height,width])=>overlaps(left+4,width-8)&&run.y+38>height-21&&run.y<height)) return "ban";
  const [door,level] = stage.exit;
  if (overlaps(door,42) && Math.abs(run.y+38-level)<48 && run.wished && (run.index!==1 || run.warped)) {
    run.done=true;
    return "clear";
  }
}

const sprite = [
  "  #      #  "," #o#    #o# "," #oo####oo# "," #oowwwwww# ","#wwwwwwwwww#","#ww#www#www#","#wpww#wwwpw#"," #wwwwwwww# ",
  "  #rrrrrr#  "," r#wwwwow#  ","r #wwwooow# ","  #ww##ww#  ","  ###  ###  "
];
const colors = {"#":"#241734",o:"#ff9c47",w:"#fff4dc",p:"#ff93a2",r:"#ff3449"};
export function start(root,signal,record,unlocked=0) {
  root.innerHTML = `<div class="run-world">
    <div class="run-hud"><b></b><span></span></div>
    <canvas width="960" height="480" aria-label="跳台游戏。方向键移动，空格跳跃，E 分身，R 重来"></canvas>
    <button class="tool" data-restart>↻ 重来</button>
    <div class="run-keys"><button data-key="left">◀</button><button data-key="right">▶</button><span>A / D 移动　空格跳跃</span><button data-key="copy" hidden>分身 E</button><button data-key="jump">跳跃 ↑</button></div>
    <div class="run-result"><small>WISH COMPILER　✦　03</small><h2></h2><p></p><div></div></div>
  </div>`;
  const find=selector=>root.querySelector(selector);
  const canvas=find("canvas"), ctx=canvas.getContext("2d"), panel=find(".run-result"), tip=find(".run-hud span");
  const held=new Set();
  let run, stage, deaths=0, frame, last, flash=0, camera=0, expired=0;
  function menu(done=false) {
    cancelAnimationFrame(frame);
    panel.hidden=false;
    panel.querySelector("h2").textContent=done ? (run.index===2 ? "上线了，猫也下班了。" : "补丁已合并！") : "许愿式编程";
    panel.querySelector("p").textContent=done ? "本关被封 "+deaths+" 次。"+["断桥有了永久的临时方案。","现在你知道数组最后一个元素怎么来的了。","昨天的你发来消息：记得给我带罐头。"][run.index] : "顶开星星方块，找到发布门。掉下去也没关系，猫有无限条命。";
    const list=panel.querySelector("div");
    list.replaceChildren();
    stages.forEach((level,index)=>{
      const button=document.createElement("button");
      button.className="action";
      button.textContent=(index>unlocked?"锁定　":index===unlocked?"▶　":"✓　")+"0"+(index+1)+"　"+level.title;
      button.disabled=index>unlocked;
      button.onclick=()=>begin(index);
      list.append(button);
    });
    list.children[Math.min(unlocked,2)].focus();
  }
  function begin(index) {
    cancelAnimationFrame(frame);
    panel.hidden=true;
    held.clear();
    run=createRun(index);
    stage=stages[index];
    camera=flash=deaths=expired=0;
    find(".run-hud b").textContent="0"+(index+1)+" / 03　"+stage.title;
    tip.textContent=stage.hint;
    find('[data-key="copy"]').hidden=index!==2;
    last=performance.now();
    frame=requestAnimationFrame(loop);
  }
  function press(key) {
    if (panel.hidden===false) return;
    held.add(key);
    if(key==="jump") run.queue=.14;
    if(key==="copy") {
      if(copyCat(run)) {
        flash=.18;
        tip.textContent="分身已签到。防火墙解除，向右冲！";
      } else tip.textContent=run.wished?"站到左边的黄色开关上再按 E。":"先去顶开星星方块！";
    }
  }
  const keys={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowUp:"jump",KeyW:"jump",Space:"jump",KeyE:"copy"};
  window.addEventListener("keydown",event=>{
    if (!panel.hidden || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code==="KeyR") {begin(run.index);return;}
    if(!keys[event.code])return;
    event.preventDefault();
    if (!event.repeat) press(keys[event.code]);
  },{signal});
  window.addEventListener("keyup",event=>held.delete(keys[event.code]),{signal});
  window.addEventListener("blur",()=>held.clear(),{signal});
  root.querySelectorAll("[data-key]").forEach(button=>{
    button.onpointerdown=event=>{button.setPointerCapture(event.pointerId);press(button.dataset.key);};
    button.onlostpointercapture=()=>held.delete(button.dataset.key);
    button.onclick=event=>{if(!event.detail){press(button.dataset.key);held.delete(button.dataset.key);}};
  });
  find("[data-restart]").onclick=()=>menu();
  signal.addEventListener("abort",()=>cancelAnimationFrame(frame),{once:true});
  function rect(x,y,width,height,color) {ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),width,height);}
  function label(text,x,y,color="#fff5cb",size=18) {
    ctx.fillStyle=color;ctx.font="bold "+size+"px monospace";ctx.textAlign="center";ctx.fillText(text,x,y);
  }
  function cat(x,y,dir,time) {
    ctx.save();ctx.translate(Math.round(x)+17,Math.round(y));ctx.scale(dir,1);
    sprite.forEach((row,iy)=>[...row].forEach((pixel,ix)=>{
      if(colors[pixel])rect(ix*3-18,iy*3+(iy>10&&run.vx&&run.ground?Math.round(Math.sin(time/55)*2)*(ix<6?1:-1):0),3,3,colors[pixel]);
    }));
    ctx.restore();
  }
  const narrow=matchMedia("(orientation: portrait)");
  function draw(time) {
    const view=narrow.matches?540:960;
    if(canvas.width!==view) canvas.width=view;
    camera=Math.max(0,Math.min(1800-view,run.x-view*.44));
    const sky=ctx.createLinearGradient(0,0,0,480);
    const theme=[["#1a164c","#f27692"],["#0c244a","#36d6c5"],["#321355","#ff794a"]][run.index];
    sky.addColorStop(0,theme[0]);sky.addColorStop(1,theme[1]);rect(0,0,960,480,sky);
    for(let index=0;index<78;index++)rect((index*157+960-camera*.08)%960,(index*59)%290,3,3,"#fff1bbab");
    ctx.fillStyle="#fff1c7";ctx.beginPath();ctx.arc(view*.76-camera*.1,144,64,0,7);ctx.fill();
    for(let layer=1;layer<=2;layer++)for(let tower=0;tower<40;tower++){
      const x=tower*54-camera*.24*layer, y=192+layer*38+Math.sin(tower*15.7+layer)*75;
      rect(x,y,48,480,layer===1?"#49347299":"#221d51c9");
      for(let floor=0;floor<12;floor++)rect(x+8+(floor%3)*10,y+8+floor*16,10,4,floor%2?"#ffbd867a":"#78ddf5b0");
    }
    ctx.save();ctx.translate(-Math.round(camera),0);
    function platform([left,y,width],patch=false) {
      rect(left,y,width,patch?22:480-y,"#171634");
      rect(left,y,width,8,patch?"#ffe082":"#6aefd2");
      for(let dx=4;dx<width-10;dx+=20)rect(left+dx,y+10,9,6,patch?"#f38f55":"#5175a1");
    }
    stage.floor.forEach(item=>platform(item));
    if(run.wished)stage.patches?.forEach(item=>platform(item,true));
    for(const [x,y,width] of stage.spikes) {
      for(let dx=0;dx<width-10;dx+=21)for(let row=0;row<8;row++)rect(x+dx+10-row,y-24+row*3,1+row*2,3,row<3?"#ffd6ed":"#ff3278");
      label("封号",x+width/2,y+34,"#ff87bf",15);
    }
    const [bx,by]=stage.block;
    rect(bx,by,44,44,"#6f3962");rect(bx+2,by+2,40,36,run.wished?"#796581":"#ffb42c");
    label(run.wished?"✓":"✦",bx+22,by+30,"white",27);
    const [door,y]=stage.exit;
    rect(door-4,y-68,50,68,"#fff8bd");rect(door,y-64,42,64,"#4c2566");
    label("发布",door+21,y-80);label("➜",door+21,y-22);
    if(run.index===1&&run.wished)label("◀  [-1]",55,355);
    if(run.index===2) {
      rect(460,336,70,9,run.clone?"#78ffbc":"#ffdd43");
      if(run.clone) {ctx.globalAlpha=.65;cat(476,301,1,time);ctx.globalAlpha=1;}
      else {rect(1144,0,10,480,"#ff497d");label("需要分身",1100,110);}
    }
    cat(run.x,run.y,run.direction,time);
    ctx.restore();
    if(flash>0){ctx.globalAlpha=flash;rect(0,0,960,480,"#fff1ca");ctx.globalAlpha=1;}
  }
  function loop(now) {
    let elapsed=Math.min(.05,(now-last)/1000);
    last=now;
    flash=Math.max(0,flash-elapsed);
    if(expired && now>expired) {tip.textContent=run.wished?stage.wish:stage.hint;expired=0;}
    while(elapsed>0) {
      const dt=Math.min(elapsed,1/120);
      elapsed-=dt;
      const event=advance(run,Number(held.has("right"))-Number(held.has("left")),dt);
      if(event==="clear") {
        unlocked=Math.max(unlocked,run.index+1);
        record(unlocked);
        menu(true);return;
      }
      if(event==="ban") {
        deaths++;
        run=createRun(run.index);held.clear();camera=0;
        tip.textContent="封号 "+deaths+" 次 · 申诉成功！"+(deaths>2?stage.wish:"");
        expired=now+2400;
      }
      if(event==="wish"||event==="warp") {tip.textContent=event==="warp"?"负下标生效！向左跳到发布门。":stage.wish;expired=0;flash=.18;}
    }
    draw(now);
    frame=requestAnimationFrame(loop);
  }
  menu();
}
