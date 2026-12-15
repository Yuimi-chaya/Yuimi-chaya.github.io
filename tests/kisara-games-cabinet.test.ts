import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRun, advance, stages, copyCat } from "../src/themes/kisara/lib/catRun.js";
import { story } from "../src/themes/kisara/lib/afterHours.js";

const read = (path: string) => readFileSync(new URL("../src/themes/kisara/"+path, import.meta.url), "utf8");

test("All festival games run locally with a single accessible picker", () => {
  const page=read("pages/GamesPage.astro");
  const runtime=read("lib/gamesPage.js");
  assert.doesNotMatch(page+runtime, /<iframe|https?:|gamePicks|data-game-scene-jump/);
  assert.match(page,/data-event-id/);
  assert.match(page,/aria-pressed/);
  assert.match(page,/<dialog/);
  assert.match(runtime,/current\.aborted/);
  assert.match(runtime,/session\?\.abort/);
  assert.match(runtime,/astro:before-swap/);
  assert.match(runtime,/kisara-game-investigation/);
  assert.match(runtime,/ArrowRight/);
});

test("All seven story endings are reachable from the first night", () => {
  const found = new Set<string>();
  function visit(id:string, path:string[]) {
    assert.ok(!path.includes(id));
    const scene=story[id as keyof typeof story];
    assert.ok(scene);
    const last=scene.at(-1);
    if(typeof last==="string") found.add(last);
    else for(const [,next] of last as string[][])visit(next,[...path,id]);
  }
  visit("opening",[]);
  assert.equal(found.size,7);
});

test("A spike bans the cat before it reaches the next platform",()=>{
  const run=createRun(2);
  for(let tick=0;tick<120;tick++) if(advance(run,1,1/120)==="ban")return;
  assert.fail("spike missed");
});

const routes=[
[220,'jump',308,452,612,760,917,1090,1220,1340,1507,1712],
[95,280,470,718,'jump',492,283,59,'warp',1650,1475,1240,989],
[125,300,487,716,'jump',480,'copy',705,914,1090,1260,1432,1720]
];
routes.forEach((route,index)=>{
  test("A walkable route to "+stages[index].title,()=>{
    const run=createRun(index);
    assert.equal(copyCat(run),false);
    const tick=(direction:number)=>{
      const event=advance(run,direction,1/120);
      assert.notEqual(event,"ban");
      return event;
    };
    for(const [step,target] of route.entries()){
      if(target==="copy"){
        assert.ok(run.onSwitch && run.wished);
        assert.equal(copyCat(run),true);
        continue;
      }
      if(target==="warp"){
        for(let count=0;count<100;count++) if(tick(-1)==="warp")break;
        assert.ok(run.warped);
        continue;
      }
      if(target==="jump"){
        run.queue=.14;
        for(let count=0;count<100;count++)tick(0);
        assert.ok(run.wished);
        continue;
      }
      assert.equal(typeof target,"number");
      if(step>0&&Math.abs(Number(target)-run.x)>115)run.queue=.14;
      for(let count=0;count<185&&!run.done;count++){
        const distance=Number(target)-run.x;
        tick(Math.abs(distance)>run.vx**2/3800+1?Math.sign(distance):0);
        if(!run.vx&&run.ground&&Math.abs(distance)<3)break;
      }
    }
    assert.ok(run.done);
  });
});
