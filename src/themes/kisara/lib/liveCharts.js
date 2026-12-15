export const lineup = [
  ["kisara", "木更", "点按", "D", "◆"],
  ["ayano", "绫乃", "长按", "F", "▥"],
  ["shu", "修", "双击", "J J", "×2"],
  ["sharon", "莎朗", "上滑", "K ↑", "↑"]
];

// Each symbol spans half a beat. F sustains for one beat, J repeats on the next eighth.
export const charts = [
  {
    title: "恋爱循环", level: "轻松", bpm: 120, offset: 44015,
    bars: [
      "D...D...", "F...D...", "D.D.J...", "D...K...",
      "D...J...", "F...D.D.", "D.K.D...", "J...K...",
      "F...D...", "D...J...", "F...K...", "D.D.D...",
      "D...F...", "J...D.K.", "D.D.J...", "F...K..."
    ]
  },
  {
    title: "愛♡スクリ～ム！", level: "进阶", bpm: 132, offset: 43821,
    bars: [
      "D.D.F...", "J...K...", "D..D..K.", "F...J...",
      "D.D.D.D.", "F...K...", "F.......", "....D.K.",
      "J.D.K.D.", "F...D.D.", "J...J.K.", "D.D.F...",
      "K.D.J...", "F...D.K.", "J.D.D.D.", "F...K..."
    ]
  },
  {
    title: "花の塔", level: "挑战", bpm: 170, offset: 38909,
    bars: [
      "D.D.K...", "F...D.D.", "J...D.K.", "D.D.F...",
      "K...D.D.", "J...F...", "D.D.K.D.", "F...J...",
      "D.K.D.K.", "J.D.F...", "D.D.J...", "K...F...",
      "D...D...", "F.......", "D.D.D.D.", "J...K...",
      "D.K.J.D.", "F...D.K.", "J...J.D.", "D.D.F...",
      "K.D.K.D.", "J.D.F...", "D.D.J.K.", "F...D.K."
    ]
  }
];

export function compileChart(chart) {
  const tick = 30000 / chart.bpm;
  return [...chart.bars.join("")].flatMap((letter, index) => {
    if (letter === ".") return [];
    const lane = "DFJK".indexOf(letter);
    const time = chart.offset + tick * index;
    const end = time + [0, 2*tick, tick, 0][lane];
    return [{ lane, time, end }];
  });
}
