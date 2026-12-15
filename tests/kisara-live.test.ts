import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { charts, compileChart, lineup } from "../src/themes/kisara/lib/liveCharts.js";

const tracks = JSON.parse(readFileSync("public/themes/fuyukawa-kagari/music/manifest.json", "utf8"));
for (const chart of charts) {
  test(`Bayron Live / ${chart.title}`, () => {
    const src = "/themes/fuyukawa-kagari/music/" + encodeURIComponent(chart.title) + ".mp3";
    assert.ok(tracks.some((track: {src: string}) => track.src === src));
    assert.ok(existsSync("public" + decodeURIComponent(src)));
    for (const bar of chart.bars) assert.match(bar, /^[DFJK.]{8}$/);
    const notes = compileChart(chart);
    assert.equal(notes[0].time, chart.offset);
    assert.deepEqual(new Set(notes.map(note => note.lane)), new Set([0,1,2,3]));
    notes.forEach(({lane,time,end}, index) => {
      assert.ok(lineup[lane]);
      assert.ok(Math.abs(end-time-[0,60000,30000,0][lane]/chart.bpm)<0.001);
      if (index) assert.ok(time > notes[index-1].end);
    });
  });
}
