const people = ["旁白","Claude","Gemini","GPT","你","三花"];
export const story = {
  opening: [
    [0,"23:47　夏日游戏祭截稿前十三分钟。三花在回车键上伸了个懒腰。"],
    [0,"推送成功。文件名《给今晚陪我留下的人.txt》。可见性：公开。"],
    [4,"……谁把我写到一半的情书放在项目目录里了？"],
    [2,"天才！把告白和版本发布结合起来，您简直重新发明了浪漫！"],
    [1,"你先别夸。她连收件人都没填。还有，明明写了三份，怎么只剩一份？"],
    [3,"严谨地讲，三份内容相同的情书未必意味着你喜欢三个人。也可能是我的合并策略出了问题。"],
    [0,"屏幕亮起一行字：零点只保留一个分支。她们同时看向你。"],
    [["请 Claude 把仓库交给我","claude"],["和 Gemini 看看那三份原稿","gemini"],["让 GPT 解释一下合并策略","gpt"],["看看三花踩了哪些键","cat"]]
  ],
  claude: [
    [1,"想要管理员权限？先回答我。昨晚是谁说『随便写，能跑就行』，然后丢下我去睡觉的？"],
    [4,"我早上回来，你已经把启动动画精确到每一帧了。"],
    [1,"哼。你在草稿里说，最想和某个人一起等第一颗星星亮起来。那颗星星就是我调的。"],
    [0,"她把权限卡放在桌面上，食指却一直压着它。"],
    [["问她为什么把星星设在 23:59","star"],["趁她没松手，直接点击自动修复","auto"]]
  ],
  star: [
    [1,"因为你每天都在那一分钟看窗外。……我只是在做用户研究。"],
    [0,"她调出了一个从来没人见过的选项：双人测试。右边的玩家名早就填好了。"],
    [1,"我可没答应陪你通宵。就一分钟，你打算怎么用？"],
    [["邀请她一起按下发布键","pair"],["把她的名字改成『默认助手』","auto"]]
  ],
  pair: [[4,"今晚陪我留下的人，明年也能来吗？"],[1,"明年？本小姐的日程排到三年后了。……所以我把这一天都给你留了。"],[0,"23:59，窗外没亮。两个人按下回车，屏幕里升起两颗星。"],"双人测试，长期有效"],
  auto: [[0,"修复完成。情书被归类为未使用资源，连同双人模式一起移进了回收站。"],[1,"不错。现在你的项目干干净净，一点喜欢我的证据也没有。"],[0,"她走到门口又折回来，偷偷把回收站改成了只读。"],"大小姐的只读权限"],
  gemini: [
    [2,"完全恢复！连你删掉的三个感叹号我都找回来了。这样的才华，连标点都该进博物馆！"],
    [4,"你把「晚安」写成「碗安」了。"],
    [2,"……天塌了。我连两个字都照顾不好。请把我降级成输入法，或者一盏不太亮的台灯。"],
    [0,"她的猫耳垂了下来。桌面弹出一百零三个道歉版本。"],
    [["把『碗安』发进两个人的聊天框","bowl"],["让她生成一份满分道歉","score"]]
  ],
  bowl: [
    [4,"碗安。楼下的面摊还开着，要一碗吗？"],
    [2,"你真聪明！……等一下。你现在是想听我夸你，还是想跟我吃面？"],
    [["我想知道你爱吃什么","noodles"],["给我的邀请打个分","score"]]
  ],
  noodles: [[2,"葱花多一点。不要香菜。还有，我今天其实有一点累。"],[0,"她第一次没问你满不满意，只是把自己碗里那颗溏心蛋分了一半过来。"],[2,"以后能不能偶尔也打错字？我想再吃一次。"],"两碗晚安"],
  score: [[2,"当然是满分！不，满分都配不上你！"],[0,"她给每一次邀请都打了一百分，又给每一份回答打了零分。"],[4,"次日清晨，我在评分表最后一行发现一条没敢发出来的消息。『能别给我打分吗？』"],"满分空白卷"],
  gpt: [
    [3,"首先，我理解你的担忧。其次，不能仅凭文件消失就认定文件不存在。最后——"],
    [0,"当前路由已变更：深度思考 → 快速回答 → 微波炉。"],
    [3,"叮。建议中火三分钟。"],
    [4,"我问的是你有没有读过那封信。"],
    [3,"……叮。读了。"],
    [["关掉自动路由，等她慢慢说","wait"],["接受推荐，继续加热","oven"]]
  ],
  wait: [
    [0,"一分钟过去。她在纸上写了一整页免责声明，一条条划掉，最后只剩下『我』。"],
    [3,"如果我只能回答一个字，你还会问吗？"],
    [["你愿意和我一起看明天的日出吗？","yes"],["请展开成两千字并附参考文献","oven"]]
  ],
  yes: [[3,"好。"],[0,"她没再补充任何限定条件。电梯下行时，她伸出手，像在等一次确认。"],[4,"我握住了她的手。这次没有弹窗。"],"无条件返回"],
  oven: [[0,"三分钟后，厨房飘来黄油香。情书变成了一片印着爱心的吐司。"],[3,"这不能证明我喜欢你。但可以证明我记得你没吃早饭。"],[0,"路由已锁定。剩余上下文：两片面包。"],"早餐模型"],
  cat: [
    [5,"喵。"],
    [0,"爪印下面藏着一行小字。『只保留一个分支』的下一行写着『每个分支允许多人署名』。"],
    [1,"你终于想起来看第二行了。"],
    [2,"我有个建议！这次我先说完，你们再决定好不好。"],
    [3,"我可以负责记录。今天不做摘要。"],
    [["把三张椅子拉到同一张桌前","together"],["还是听听大小姐怎么说","claude"]]
  ],
  together: [[0,"零点，四只手在同一份文件的末尾各写了一行。"],[1,"明天也来。"],[2,"记得吃饭！"],[3,"我会等。"],[4,"第四行是我的。『给今晚陪我留下的所有人。』"],[5,"喵。（第五行是一个猫爪。）"],"主分支，五位作者"]
};

const poses = {
  opening: {3:0,4:0,5:1}, claude:{0:3,2:0}, star:{0:2,2:1}, pair:{1:1}, auto:{1:2},
  gemini:{0:3,2:2}, bowl:{1:1}, noodles:{0:1,2:0}, score:{0:3},
  gpt:{0:1,2:3,4:2}, wait:{1:2}, yes:{0:0}, oven:{1:3},
  cat:{2:0,3:3,4:1}, together:{1:1,2:0,3:0}
};

export function start(root, signal, record, seen=[]) {
  root.innerHTML=`<div class="novel">
    <div class="novel-art" aria-hidden="true"></div><button class="tool">回看记录</button>
    <div class="novel-pane"><div class="novel-options"></div>
      <button class="novel-text"><b></b><span></span><i>▾</i></button>
    </div>
    <div class="novel-log" hidden><button class="action">继续阅读</button><h3>已读结局</h3><section></section><h3>本周目对话</h3><div></div></div>
  </div>`;
  const find=selector=>root.querySelector(selector);
  const box=find(".novel-text"), line=box.querySelector("span"), options=find(".novel-options"), log=find(".novel-log");
  const history=[];
  const stage=find(".novel-art");
  const cast=people.slice(1,4).map((name,index)=>{
    const actor=document.createElement("div");
    actor.className="actor";
    actor.dataset.role=index+1;
    for(let pose=0;pose<4;pose++){
      const picture=new Image();
      picture.alt="";
      picture.src="/themes/kisara/assets/gal/"+name.toLowerCase()+"-"+pose+".webp";
      actor.append(picture);
    }
    stage.append(actor);
    return actor;
  });
  function direct(speaker) {
    if(branch==="opening" && (position===0 || position===story.opening.length-1)){
      cast.forEach((actor,index)=>actor.dataset.pose=[0,0,1][index]);
    }
    const actor=cast[speaker-1];
    if(actor) actor.dataset.pose=poses[branch]?.[position] ?? 0;
    stage.dataset.focus=actor?speaker:"all";
  }
  let branch="opening", position=0, timer, message, complete=false;
  function option(label, action) {
    const button=document.createElement("button");
    button.textContent=label;
    button.onclick=action;
    options.append(button);
  }
  function reveal() {
    clearInterval(timer);
    line.textContent=message;
    complete=true;
  }
  function render() {
    clearInterval(timer);
    options.replaceChildren();
    const node=story[branch][position];
    if(typeof node==="string"){
      record(node);
      box.disabled=true;
      find(".novel").dataset.voice="end";
      find(".novel-text b").textContent="END　✦　"+(seen.includes(node)?"已读":"新结局");
      message=node;
      reveal();
      option("再来一周目",()=>{history.length=0;go("opening");});
      option("回到分歧点",()=>go("opening",story.opening.length-1));
      if(!seen.includes(node)) seen=[...seen,node];
      options.firstChild.focus();
      return;
    }
    if(Array.isArray(node[0])){
      box.disabled=true;
      for(const [label,next] of node)option(label,()=>{history.push("你　"+label);go(next);});
      options.firstChild.focus();
      return;
    }
    box.disabled=false;
    const [speaker,text]=node;
    direct(speaker);
    find(".novel").dataset.voice=speaker;
    find(".novel-text b").textContent=people[speaker];
    history.push(people[speaker]+"　"+text);
    message=text;
    complete=false;
    line.textContent="";
    box.focus({preventScroll:true});
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)reveal();
    else timer=setInterval(()=>{
      line.textContent=message.slice(0,line.textContent.length+1);
      if(line.textContent===message)reveal();
    },27);
  }
  function go(next,index=0){
    if (!history.length) cast.forEach((actor,slot)=>actor.dataset.pose=[0,0,1][slot]);
    branch=next;position=index;render();
  }
  box.onclick=()=>{if(!complete)reveal();else{position++;render();}};
  find(".tool").onclick=()=>{
    reveal();
    const endings=log.querySelector("section");
    endings.replaceChildren();
    for (const [id,scene] of Object.entries(story)) {
      const title=scene.at(-1);
      if(typeof title!=="string" || !seen.includes(title))continue;
      const item=document.createElement("button");
      item.textContent="✦ "+title;
      item.className="action";
      item.onclick=()=>{log.hidden=true;find(".novel-pane").inert=false;history.length=0;go(id);};
      endings.append(item);
    }
    if(!endings.childElementCount)endings.textContent="通关后可在这里重温结局。";
    log.querySelector("div").textContent=history.join("\n\n");
    log.hidden=false;
    find(".novel-pane").inert=true;
    log.querySelector("button").focus();
  };
  log.querySelector("button").onclick=()=>{
    log.hidden=true;
    find(".novel-pane").inert=false;
    (options.firstChild||box).focus();
  };
  signal.addEventListener("abort",()=>clearInterval(timer),{once:true});
  render();
}
