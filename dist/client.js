window.__ModuleLoader__.load({id: "dsh-minesweeper", factory(require) { const module = {exports:{}};
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var React5 = __toESM(require("react"), 1);

// src/shared/channel.ts
var CHANNEL = "/dsh-minesweeper";
var PANEL = "dsh-minesweeper";

// src/shared/rules.ts
var MODES = {
  easy: { label: "初级", width: 9, height: 9, mines: 10, reference: 60 },
  normal: { label: "中级", width: 16, height: 16, mines: 40, reference: 180 },
  hard: { label: "高级", width: 30, height: 16, mines: 99, reference: 480 }
};
var modes = Object.keys(MODES);
var HIDDEN = -1;
var FLAG = -2;
var BLAST = -3;
var statuses = {
  ready: "未开始",
  running: "进行中",
  paused: "已暂停",
  won: "胜利",
  lost: "失败",
  abandoned: "已放弃"
};
var actions = {
  open: "开格",
  flag: "插旗",
  chord: "快速开格",
  pause: "暂停",
  resume: "继续",
  abandon: "放弃"
};
var official = (s) => s === "won" || s === "lost";
var active = (s) => s === "ready" || s === "running" || s === "paused";
function column(x) {
  return (x < 26 ? "" : column(Math.floor(x / 26) - 1)) + String.fromCharCode(65 + x % 26);
}
var coord = (i, width) => column(i % width) + (1 + Math.floor(i / width));
function replayAt(game, n) {
  const cells = Array(game.width * game.height).fill(HIDDEN);
  const end = Math.min(game.steps.length, Math.max(0, Math.trunc(n)));
  for (let k = 0; k < end; k++) for (const [i, value2] of game.steps[k].changes) cells[i] = value2;
  const last = game.steps[end - 1];
  return { cells, elapsed: last?.elapsed ?? 0, status: last?.status ?? "ready", last };
}
var actionLabel = (s) => s.action === "flag" && s.changes[0]?.[1] === HIDDEN ? "撤旗" : actions[s.action];

// src/client/common.tsx
var React = __toESM(require("react"), 1);

// src/shared/highlights.ts
var reasonLabels = { blast: "踩雷", lucky: "冒险成功", slow: "长考" };
function reasonText(focus, reason) {
  return reason === "slow" ? "长考 " + Number((focus.gapMs / 1e3).toFixed(1)) + " 秒" : reasonLabels[reason];
}

// src/client/common.tsx
var paths = {
  mine: "M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14M9 11a3 3 0 0 1 3-3",
  flag: "M5 21V4c4-5 9 4 15 0v10c-6 4-11-5-15 0",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l3 2",
  back: "M20 12H4m6-6-6 6 6 6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  play: "M7 4v16l13-8z",
  pause: "M8 5v14m8-14v14",
  restart: "M4 4v6h6M4 10a8 8 0 1 1 2 8",
  check: "m5 12 5 5L20 7",
  mouse: "M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 2v8m-7 0h14",
  history: "M4 4v5h5m-5 0a9 9 0 1 1 1 9m7-11v5l3 2",
  stars: "m9 4 2.2 5.8L17 12l-5.8 2.2L9 20l-2.2-5.8L1 12l5.8-2.2zM19 2v6m-3-3h6M19 16v6m-3-3h6",
  graph: "M3 3v18h18M6 16l5-6 4 2 6-8",
  book: "M12 6Q8 2 2 5v14q6-3 10 1 4-4 10-1V5q-6-3-10 1v14",
  board: "M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M9 3v18m6-18v18M3 9h18M3 15h18"
};
function Icon({ name, size = 18 }) {
  return /* @__PURE__ */ React.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: name === "flag" ? "currentColor" : "none",
      stroke: "currentColor",
      strokeWidth: name === "pause" ? 2.6 : 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true
    },
    /* @__PURE__ */ React.createElement("path", { d: paths[name] })
  );
}
function elapsed(ms) {
  const secs = Math.max(0, Math.floor(ms / 1e3));
  return String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
}
var seconds = (ms) => Number((ms / 1e3).toFixed(2)) + " 秒";
function HighlightTags({ focus }) {
  return /* @__PURE__ */ React.createElement("span", { className: "ms-tags" }, focus.reasons.map((reason) => /* @__PURE__ */ React.createElement("span", { className: "ms-tag " + reason, key: reason }, /* @__PURE__ */ React.createElement(Icon, { name: reason === "blast" ? "mine" : reason === "slow" ? "clock" : "stars", size: 14 }), reasonText(focus, reason))));
}
var percent = (value2) => value2 === null ? "—" : Number((value2 * 100).toFixed(1)) + "%";
function date(t) {
  return new Date(t).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}
function Difficulty({
  value: value2,
  onChange,
  all
}) {
  return /* @__PURE__ */ React.createElement("select", { "aria-label": "筛选难度", value: value2, onChange: (e) => onChange(e.target.value) }, all && /* @__PURE__ */ React.createElement("option", { value: "" }, "全部难度"), modes.map((m) => /* @__PURE__ */ React.createElement("option", { value: m, key: m }, MODES[m].label)));
}
function Empty({ children, icon = "history" }) {
  return /* @__PURE__ */ React.createElement("div", { className: "ms-empty" }, /* @__PURE__ */ React.createElement(Icon, { name: icon, size: 36 }), children);
}
var Board = React.memo(function Board2(p) {
  const { width, height, cells, move, practice, paused, flagMode } = p;
  const delay = React.useRef(void 0);
  const first = React.useRef(void 0);
  const latest = React.useRef(move);
  latest.current = move;
  const cancel = () => window.clearTimeout(delay.current);
  React.useEffect(() => {
    cancel();
    return cancel;
  }, [paused, !!move]);
  function click(i, v, count) {
    if (practice) {
      if (v < 0) practice(i);
      return;
    }
    if (!move) return;
    if (count >= 2 && first.current?.i === i) {
      cancel();
      if (count === 2 && first.current.v > 0 && !flagMode) move({ action: "chord", at: i });
      return;
    }
    first.current = { i, v };
    if (flagMode) move({ action: "flag", at: i });
    else if (v > 0) {
      cancel();
      delay.current = window.setTimeout(() => latest.current?.({ action: "open", at: i }), 340);
    } else move({ action: "open", at: i });
  }
  const style = {
    "--cols": width,
    "--rows": height,
    "--max": (p.small ? 32 : width === 9 ? 47 : width === 16 ? 36 : 32) + "px"
  };
  return /* @__PURE__ */ React.createElement("div", { className: "ms-board-wrap", style }, paused ? /* @__PURE__ */ React.createElement("div", { className: "ms-covered" }, /* @__PURE__ */ React.createElement(Icon, { name: "pause", size: 32 }), /* @__PURE__ */ React.createElement("b", null, "已暂停"), "棋盘和计时已冻结") : /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "ms-board",
      role: "group",
      "aria-label": "扫雷棋盘",
      onContextMenu: (e) => e.preventDefault()
    },
    /* @__PURE__ */ React.createElement("span", null),
    Array.from({ length: width }, (_, x) => /* @__PURE__ */ React.createElement("span", { key: "c" + x }, column(x))),
    Array.from({ length: height }, (_, y) => /* @__PURE__ */ React.createElement(React.Fragment, { key: y }, /* @__PURE__ */ React.createElement("span", null, y + 1), Array.from({ length: width }, (_2, x) => {
      const i = y * width + x, v = cells[i], id = coord(i, width);
      const label = v === HIDDEN ? "未打开" : v === FLAG ? "已插旗" : v === BLAST ? "雷" : v === 0 ? "空白" : String(v);
      const classes = [
        "ms-cell",
        v === HIDDEN || v === FLAG ? "shut" : "open",
        v === BLAST ? "blast" : "",
        v === FLAG ? "flag" : "",
        p.marks?.includes(i) ? "clue" : "",
        p.alt?.includes(i) ? "alternate" : "",
        p.touched?.includes(i) ? "changed" : "",
        p.focus === i ? "target" : ""
      ].join(" ");
      return /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          key: i,
          "data-cell": id,
          "data-v": v,
          className: classes,
          "aria-label": id + " " + label,
          disabled: !move && !practice,
          title: id + " · " + label,
          onClick: (e) => click(i, v, e.detail),
          onContextMenu: (e) => {
            e.preventDefault();
            cancel();
            move?.({ action: "flag", at: i });
          },
          onKeyDown: (e) => {
            if (!move) return;
            if (["f", "F", "d", "D"].includes(e.key)) {
              e.preventDefault();
              move({ action: e.key.toLowerCase() === "f" ? "flag" : "chord", at: i });
            }
          }
        },
        v === FLAG ? /* @__PURE__ */ React.createElement(Icon, { name: "flag" }) : v === BLAST ? /* @__PURE__ */ React.createElement(Icon, { name: "mine" }) : v > 0 ? v : null
      );
    })))
  ));
});
function Clock({ value: value2, running }) {
  const [time, set] = React.useState(value2);
  React.useEffect(() => {
    set(value2);
    if (!running) return;
    const since = performance.now();
    const timer = window.setInterval(() => set(value2 + performance.now() - since), 200);
    return () => window.clearInterval(timer);
  }, [value2, running]);
  return /* @__PURE__ */ React.createElement("span", { title: "有效时间" }, /* @__PURE__ */ React.createElement(Icon, { name: "clock" }), elapsed(running ? time : value2));
}

// src/client/play.tsx
var React2 = __toESM(require("react"), 1);
function Play({ dash, view, mode, setMode, start, move, review, remind }) {
  const [confirm, setConfirm] = React2.useState(null);
  const [flagMode, setFlagMode] = React2.useState(false);
  const live = view && active(view.status);
  const level = live || view ? view.mode : mode;
  const spec = MODES[level], ready = !view, paused = view?.status === "paused";
  const cells = view?.cells ?? Array(spec.width * spec.height).fill(HIDDEN);
  const count = spec.mines - cells.filter((c) => c === FLAG).length;
  const playing = live && !paused;
  React2.useEffect(() => {
    setConfirm(null);
    setFlagMode(false);
  }, [view?.id]);
  function instructions() {
    return /* @__PURE__ */ React2.createElement("div", { className: "ms-tips" }, /* @__PURE__ */ React2.createElement("span", null, /* @__PURE__ */ React2.createElement(Icon, { name: "mouse", size: 16 }), "左键开格"), /* @__PURE__ */ React2.createElement("span", null, "右键插旗或撤旗"), /* @__PURE__ */ React2.createElement("span", null, "双击数字快速开格"));
  }
  return /* @__PURE__ */ React2.createElement("div", { className: "ms-play " + (ready ? "setup " : "") + level }, /* @__PURE__ */ React2.createElement("div", { className: "ms-region" }, /* @__PURE__ */ React2.createElement("div", { className: "ms-row ms-gamebar" }, /* @__PURE__ */ React2.createElement("div", { className: "ms-row" }, /* @__PURE__ */ React2.createElement("h2", null, spec.label, "棋盘"), /* @__PURE__ */ React2.createElement("span", { className: "ms-status " + view?.status }, !view || view.status === "ready" ? "等待首开" : statuses[view.status])), /* @__PURE__ */ React2.createElement("div", { className: "ms-values" }, /* @__PURE__ */ React2.createElement("span", { title: "估计剩余雷数" }, /* @__PURE__ */ React2.createElement(Icon, { name: "flag" }), paused ? "—" : count), /* @__PURE__ */ React2.createElement(Clock, { value: view?.elapsed ?? 0, running: view?.status === "running" }))), /* @__PURE__ */ React2.createElement("div", { className: "ms-surface" }, /* @__PURE__ */ React2.createElement(
    Board,
    {
      key: view?.id ?? mode,
      ...spec,
      cells,
      paused,
      flagMode,
      move: ready ? (m) => start(mode, m) : playing ? move : void 0
    }
  ), paused && /* @__PURE__ */ React2.createElement("button", { className: "primary continue", onClick: () => move({ action: "resume" }) }, /* @__PURE__ */ React2.createElement(Icon, { name: "play" }), "继续游戏")), live && /* @__PURE__ */ React2.createElement("div", { className: "ms-toolbar" }, /* @__PURE__ */ React2.createElement(
    "button",
    {
      className: flagMode ? "selected" : "",
      "aria-pressed": flagMode,
      onClick: () => setFlagMode(!flagMode),
      disabled: paused
    },
    /* @__PURE__ */ React2.createElement(Icon, { name: "flag", size: 15 }),
    "插旗模式"
  ), /* @__PURE__ */ React2.createElement(
    "button",
    {
      disabled: view?.status === "ready",
      onClick: () => move({ action: paused ? "resume" : "pause" })
    },
    /* @__PURE__ */ React2.createElement(Icon, { name: paused ? "play" : "pause", size: 15 }),
    paused ? "继续" : "暂停"
  ), /* @__PURE__ */ React2.createElement("button", { onClick: () => setConfirm("restart") }, /* @__PURE__ */ React2.createElement(Icon, { name: "restart", size: 15 }), "重新开始"), /* @__PURE__ */ React2.createElement("button", { onClick: () => setConfirm("abandon") }, "放弃")), confirm && live && /* @__PURE__ */ React2.createElement("div", { className: "ms-strip" }, "本局将以放弃状态保存，不计入正式成绩。", /* @__PURE__ */ React2.createElement(
    "button",
    {
      className: "primary",
      onClick: () => {
        setConfirm(null);
        if (confirm === "abandon") move({ action: "abandon" });
        else start(level);
      }
    },
    "确认",
    confirm === "abandon" ? "放弃" : "重开"
  ), /* @__PURE__ */ React2.createElement("button", { onClick: () => setConfirm(null) }, "取消")), view?.last && !view.last.valid && /* @__PURE__ */ React2.createElement("p", { role: "status" }, view.last.result), live && instructions()), ready ? /* @__PURE__ */ React2.createElement("aside", { className: "ms-settings" }, /* @__PURE__ */ React2.createElement("h2", null, "选择难度"), /* @__PURE__ */ React2.createElement("p", null, dash.rows.length ? "选择棋盘，开始新的一局。" : "点击任意格开始第一局，首格一定安全。"), /* @__PURE__ */ React2.createElement("div", { className: "ms-picker" }, modes.map((m, i) => {
    const item = MODES[m];
    return /* @__PURE__ */ React2.createElement(
      "button",
      {
        key: m,
        "aria-pressed": mode === m,
        onClick: () => setMode(m),
        className: mode === m ? "chosen" : ""
      },
      /* @__PURE__ */ React2.createElement("span", { className: "ms-bars" }, [0, 1, 2].map((j) => /* @__PURE__ */ React2.createElement("i", { key: j, style: { height: 8 + j * 5, opacity: j <= i ? 1 : 0.2 } }))),
      /* @__PURE__ */ React2.createElement("span", null, /* @__PURE__ */ React2.createElement("strong", null, item.label), /* @__PURE__ */ React2.createElement("small", null, item.width, " × ", item.height, "　·　", item.mines, " 颗雷")),
      /* @__PURE__ */ React2.createElement("span", { className: "radio" }, mode === m && /* @__PURE__ */ React2.createElement(Icon, { name: "check", size: 14 }))
    );
  })), dash.reminder && /* @__PURE__ */ React2.createElement("label", { className: "ms-remind" }, /* @__PURE__ */ React2.createElement("input", { type: "checkbox", checked: dash.reminders, onChange: (e) => remind(e.target.checked) }), dash.reminders ? dash.reminder : "开启练习提醒"), /* @__PURE__ */ React2.createElement("button", { className: "primary ms-large", onClick: () => start(mode) }, "开始游戏", /* @__PURE__ */ React2.createElement(Icon, { name: "arrow" })), instructions()) : !live && view && /* @__PURE__ */ React2.createElement("aside", { className: "ms-settings" }, /* @__PURE__ */ React2.createElement("h2", null, view.status === "won" ? "成功通关" : view.status === "lost" ? "本局踩雷" : "已放弃本局"), /* @__PURE__ */ React2.createElement("p", null, "对局已保存 · ", view.revision, " 步"), /* @__PURE__ */ React2.createElement("div", { className: "ms-stats" }, /* @__PURE__ */ React2.createElement("span", null, "有效用时", /* @__PURE__ */ React2.createElement("b", null, seconds(view.elapsed))), /* @__PURE__ */ React2.createElement("span", null, "安全格比例", /* @__PURE__ */ React2.createElement("b", null, percent(view.ratio))), /* @__PURE__ */ React2.createElement("span", null, "速度分", /* @__PURE__ */ React2.createElement("b", null, view.score ?? "—"))), official(view.status) && /* @__PURE__ */ React2.createElement("button", { className: "primary ms-large", onClick: () => review(view.id) }, /* @__PURE__ */ React2.createElement(Icon, { name: "stars" }), "立即复盘"), /* @__PURE__ */ React2.createElement("button", { className: "ms-large", onClick: () => start(level) }, /* @__PURE__ */ React2.createElement(Icon, { name: "restart" }), "再来一局"), /* @__PURE__ */ React2.createElement("button", { className: "ms-large", onClick: () => setMode(level) }, "更换难度")));
}

// src/client/history.tsx
var React3 = __toESM(require("react"), 1);

// src/core/solver.ts
var verdicts = {
  safe: "确定安全",
  mine: "确定有雷",
  avoid: "可避免的冒险",
  guess: "需要猜测",
  unknown: "暂时无法判断",
  possible: "有雷与无雷均可行"
};
var topics = {
  count: "数字邻域计数",
  subset: "包含与差集",
  total: "全局雷数约束",
  search: "可行布局排除",
  risk: "优先选择确定安全格",
  guess: "无确定安全格时的选择",
  flag: "插旗依据",
  chord: "快速开格前核旗"
};

// src/shared/labels.ts
var behaviors = { good: "好操作", improve: "待改进", neutral: "中性", unknown: "暂时无法判断" };

// src/client/history.tsx
var labels = { waiting: "待处理", working: "处理中", done: "完成", error: "待重试" };
var stages = { structure: "基础复盘", model: "模型解说", memory: "记忆", growth: "曲线" };
var keys = Object.keys(stages);
function state(r) {
  const p = r.progress;
  return !official(r.status) ? "不计成绩" : p.busy ? "处理中" : p.structure !== "done" ? "待复盘" : p.model !== "done" ? "解说待补" : keys.some((k) => p[k] !== "done") ? "待重试" : "已完成";
}
function History({
  dash,
  show,
  review,
  back
}) {
  const [mode, setMode] = React3.useState(""), [status, setStatus] = React3.useState("");
  const rows = dash.rows.filter((r) => (!mode || r.mode === mode) && (!status || state(r) === status));
  return /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("h2", null, "对局与复盘"), /* @__PURE__ */ React3.createElement("div", { className: "ms-row" }, /* @__PURE__ */ React3.createElement(Difficulty, { value: mode, onChange: setMode, all: true }), /* @__PURE__ */ React3.createElement("select", { "aria-label": "筛选复盘状态", value: status, onChange: (e) => setStatus(e.target.value) }, /* @__PURE__ */ React3.createElement("option", { value: "" }, "全部状态"), ["待复盘", "处理中", "解说待补", "待重试", "已完成", "不计成绩"].map((v) => /* @__PURE__ */ React3.createElement("option", { key: v }, v))))), !rows.length ? /* @__PURE__ */ React3.createElement(Empty, null, dash.rows.length ? "没有符合筛选条件的对局" : "第一局结束后，在这里回放每一步。") : /* @__PURE__ */ React3.createElement("div", { className: "ms-list" }, rows.map((r) => /* @__PURE__ */ React3.createElement("div", { key: r.id, className: "ms-history" }, /* @__PURE__ */ React3.createElement("span", null, /* @__PURE__ */ React3.createElement("strong", null, MODES[r.mode].label, " · ", statuses[r.status]), /* @__PURE__ */ React3.createElement("small", null, date(r.created))), /* @__PURE__ */ React3.createElement("span", null, seconds(r.elapsed), /* @__PURE__ */ React3.createElement("small", null, r.score !== null ? r.score + " 分" : "安全格 " + percent(r.ratio))), /* @__PURE__ */ React3.createElement("span", { className: "ms-muted" }, state(r), r.highlights !== void 0 && /* @__PURE__ */ React3.createElement("small", null, r.highlights ? "关键操作 " + r.highlights + " 步" : "无关键操作")), /* @__PURE__ */ React3.createElement("div", { className: "ms-row" }, r.ended === null ? /* @__PURE__ */ React3.createElement("button", { onClick: back }, "继续游戏") : /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("button", { onClick: () => show(r.id, 1) }, "回放"), official(r.status) && /* @__PURE__ */ React3.createElement(
    "button",
    {
      className: "tint",
      onClick: () => r.progress.revision ? show(r.id) : review(r.id)
    },
    r.progress.revision ? "查看复盘" : "立即复盘"
  )))))));
}
function Explanation({ e, width }) {
  return /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("p", null, /* @__PURE__ */ React3.createElement("b", null, "当时"), "　", e.text), /* @__PURE__ */ React3.createElement("p", null, /* @__PURE__ */ React3.createElement("b", null, "结果"), "　", e.actual, e.action === "chord" && e.focus?.blastAt !== void 0 && " · 引爆 " + coord(e.focus.blastAt, width)), e.linked?.map((f) => /* @__PURE__ */ React3.createElement("p", { key: f.n }, "第 ", f.n, " 步 ", coord(f.at, width), " 的旗事后确认插错。当时", f.verdict === "safe" ? "可证明是安全格" : "未能证明该旗错误", "（", verdicts[f.verdict], "）。")), /* @__PURE__ */ React3.createElement("p", null, e.lesson));
}
function ReplayPage({ api, run, target, progress, back, refresh }) {
  const [data, setData] = React3.useState();
  const [n, setN] = React3.useState(target.n ?? 1), [after, setAfter] = React3.useState(false);
  const [playing, play] = React3.useState(false), [speed, setSpeed] = React3.useState(1);
  const [practice, setPractice] = React3.useState(!!target.practice), [trial, setTrial] = React3.useState();
  const [note, setNote] = React3.useState("");
  const initial = React3.useRef(target.n === void 0);
  const [light, setLight] = React3.useState(0);
  const [waiting, wait] = React3.useState(false);
  const game = data?.game, r = data?.review;
  const root = React3.useRef(null);
  React3.useEffect(() => {
    let live = true;
    run(async () => {
      const detail = await api("detail", { id: target.id });
      if (!live) return;
      if (initial.current && detail.review) {
        const review = detail.review;
        const lead = review.evidence.find((item) => item.id === review.key[0]);
        if (lead) setN(lead.n);
        initial.current = false;
      }
      setData(detail);
    });
    return () => {
      live = false;
    };
  }, [api, target.id, progress?.revision, progress?.model, run]);
  React3.useEffect(() => {
    setNote(r?.notes.find((item) => item.n === n)?.text ?? "");
  }, [n, r?.revision]);
  React3.useEffect(() => {
    if (!playing || !game) return;
    const next = after ? n + 1 : n;
    if (next > game.steps.length) {
      play(false);
      return;
    }
    const gap = game.steps[next - 1].wall - (game.steps[next - 2]?.wall ?? 0);
    const t = window.setTimeout(
      () => {
        setN(next);
        setAfter(true);
      },
      Math.max(60, gap / speed)
    );
    return () => window.clearTimeout(t);
  }, [game, n, after, playing, speed]);
  const focus = r?.evidence.find((e) => e.n === n);
  React3.useEffect(() => {
    setLight(0);
    if (!focus || practice || playing) return;
    let k = 0;
    const t = window.setInterval(() => {
      k++;
      setLight(k);
      if (k >= Math.min(10, focus.clues.length)) window.clearInterval(t);
    }, 220);
    return () => window.clearInterval(t);
  }, [focus, practice, playing]);
  if (!game) return /* @__PURE__ */ React3.createElement(Empty, null, "正在读取对局…");
  const step = game.steps[n - 1], pos = after ? n : n - 1;
  const frame = replayAt(game, pos);
  function seek(to, isAfter = false) {
    initial.current = false;
    play(false);
    setN(to);
    setAfter(isAfter);
    setPractice(false);
    setTrial(void 0);
  }
  function jump(to, train = false) {
    seek(to);
    setPractice(train);
    root.current?.scrollIntoView({ block: "start" });
  }
  function retry(redo = false, withNote = false) {
    run(async () => {
      await api("review", {
        id: target.id,
        redo,
        revision: r?.revision ?? 0,
        ...withNote ? { note: { n, text: note } } : {}
      });
      await refresh();
    });
  }
  const trainable = frame.cells.some((v) => v >= 0) && !after && official(game.status) && !!r;
  const coordAt = (i) => coord(i, game.width);
  const cards = (r?.evidence ?? []).toSorted((a, b) => Number(b.n === n) - Number(a.n === n));
  const clipped = focus?.clues.slice(0, Math.min(light, 10));
  return /* @__PURE__ */ React3.createElement("div", { ref: root, className: "ms-replay" }, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("button", { onClick: back }, /* @__PURE__ */ React3.createElement(Icon, { name: "back", size: 16 }), "对局列表"), /* @__PURE__ */ React3.createElement("h2", null, MODES[game.mode].label, " · ", practice ? "局面练习" : statuses[game.status] + "回放"), /* @__PURE__ */ React3.createElement("span", { className: "ms-muted" }, practice ? "练习不计成绩" : date(game.created))), /* @__PURE__ */ React3.createElement("div", { className: "ms-analysis " + game.mode }, /* @__PURE__ */ React3.createElement("section", { className: "ms-region" }, /* @__PURE__ */ React3.createElement("div", { className: "ms-surface" }, /* @__PURE__ */ React3.createElement(
    Board,
    {
      ...game,
      cells: frame.cells,
      small: true,
      focus: practice ? void 0 : trial?.choice ?? step?.at,
      marks: practice ? void 0 : clipped,
      alt: practice || after ? void 0 : focus?.alternatives.slice(0, 3),
      touched: after ? step?.changes.map((c) => c[0]) : void 0,
      practice: practice && !waiting ? (choice) => run(async () => {
        wait(true);
        try {
          setTrial(await api("practice", { id: game.id, n, choice }));
          setPractice(false);
        } finally {
          wait(false);
        }
      }) : void 0
    }
  )), practice ? /* @__PURE__ */ React3.createElement("div", { className: "ms-box" }, /* @__PURE__ */ React3.createElement("strong", null, "选择一个能证明安全的未开格"), /* @__PURE__ */ React3.createElement("p", null, "原操作和结局已隐藏。点击格子提交，也可以选择被旗标记的格子。如果无法证明，直接查看解析。"), /* @__PURE__ */ React3.createElement("button", { onClick: () => setPractice(false) }, "查看解析")) : /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("b", null, "第 ", n, " / ", game.steps.length, " 步 · ", after ? "操作后" : "操作前"), /* @__PURE__ */ React3.createElement("span", { className: "ms-muted" }, statuses[frame.status], " · ", seconds(frame.elapsed))), /* @__PURE__ */ React3.createElement(
    "input",
    {
      type: "range",
      min: 0,
      max: game.steps.length,
      value: pos,
      "aria-label": "回放步号",
      onChange: (e) => {
        const i = +e.target.value;
        seek(Math.max(1, i), !!i);
      }
    }
  ), /* @__PURE__ */ React3.createElement("div", { className: "ms-toolbar" }, /* @__PURE__ */ React3.createElement("button", { disabled: !pos, onClick: () => seek(Math.max(1, pos - 1), pos > 1) }, "上一步"), /* @__PURE__ */ React3.createElement(
    "button",
    {
      onClick: () => {
        initial.current = false;
        if (!playing && pos === game.steps.length) seek(1);
        play(!playing);
      }
    },
    playing ? "暂停播放" : "按时间播放"
  ), /* @__PURE__ */ React3.createElement("select", { "aria-label": "播放速度", value: speed, onChange: (e) => setSpeed(+e.target.value) }, [1, 2, 5, 10].map((s) => /* @__PURE__ */ React3.createElement("option", { key: s, value: s }, s, "×"))), /* @__PURE__ */ React3.createElement("button", { disabled: pos >= game.steps.length, onClick: () => seek(pos + 1, true) }, "下一步")), /* @__PURE__ */ React3.createElement("div", { className: "ms-box" }, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("b", null, actionLabel(step), " ", step.at !== void 0 ? coordAt(step.at) : "", " · ", step.result), /* @__PURE__ */ React3.createElement("button", { onClick: () => seek(n, !after) }, after ? "看操作前" : "看操作后")), /* @__PURE__ */ React3.createElement("p", null, "橙框为目标，蓝框为依据数字，绿框为可证明安全格。操作后描边显示变化。"), trial && /* @__PURE__ */ React3.createElement("div", { className: "ms-strip" }, "练习选择 ", coordAt(trial.choice), " · ", verdicts[trial.decision.verdict], "。", trial.decision.text), /* @__PURE__ */ React3.createElement("div", { className: "ms-row" }, trainable && /* @__PURE__ */ React3.createElement("button", { className: "tint", onClick: () => jump(n, true) }, "再试一次"), focus?.linked?.map((f) => /* @__PURE__ */ React3.createElement("button", { key: f.n, onClick: () => jump(f.n) }, "看第 ", f.n, " 步的旗"))), official(game.status) && /* @__PURE__ */ React3.createElement("div", { className: "ms-note" }, /* @__PURE__ */ React3.createElement(
    "input",
    {
      placeholder: "第 " + n + " 步，我当时的想法（可选）",
      "aria-label": "步骤备注",
      value: note,
      maxLength: 500,
      onChange: (e) => setNote(e.target.value)
    }
  ), /* @__PURE__ */ React3.createElement("button", { onClick: () => retry(true, true), disabled: progress?.busy }, r && !focus ? "保存备注" : "保存并复盘"))))), !practice && /* @__PURE__ */ React3.createElement("aside", null, official(game.status) ? /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("h3", null, "本局复盘"), /* @__PURE__ */ React3.createElement("div", { className: "ms-row" }, !progress?.busy && (!r || keys.some((k) => progress?.[k] !== "done")) && /* @__PURE__ */ React3.createElement("button", { className: "tint", onClick: () => retry() }, r ? "重试未完成项" : "立即复盘"), r && /* @__PURE__ */ React3.createElement("button", { onClick: () => retry(true), disabled: progress?.busy }, "重新复盘"))), progress && /* @__PURE__ */ React3.createElement("div", { className: "ms-progress" }, keys.map((k) => /* @__PURE__ */ React3.createElement("span", { key: k, title: stages[k] }, k === "model" && r?.model === "skipped" ? cards.length ? "解说 · 可重新生成" : "无需解说" : k === "model" && progress.model === "error" ? "解说待补" : stages[k] + " · " + labels[progress[k]]))), r && /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("h3", null, "关键操作 · ", cards.length, " 步"), /* @__PURE__ */ React3.createElement("span", { className: "ms-muted" }, "本局长考 ≥ ", seconds(r.slowMs))), !cards.length && /* @__PURE__ */ React3.createElement("p", { className: "ms-strip" }, "本局没有冒险成功、长考或踩雷。仍可用进度条回放整局。"), /* @__PURE__ */ React3.createElement("div", { className: "ms-cards" }, cards.map((e) => {
    const commentary = r.commentary?.items.find((i) => i.id === e.id);
    return /* @__PURE__ */ React3.createElement("article", { key: e.id, className: "ms-box ms-moment " + (e.n === n ? "selected" : "") }, /* @__PURE__ */ React3.createElement(
      "button",
      {
        className: "ms-cardlink",
        "aria-current": e.n === n ? "step" : void 0,
        onClick: () => jump(e.n)
      },
      e.focus && /* @__PURE__ */ React3.createElement(HighlightTags, { focus: e.focus }),
      /* @__PURE__ */ React3.createElement("b", null, "第 ", e.n, " 步 · ", actions[e.action], " ", coordAt(e.at)),
      /* @__PURE__ */ React3.createElement(Icon, { name: "arrow", size: 15 })
    ), /* @__PURE__ */ React3.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React3.createElement("strong", null, topics[e.topic], " · ", verdicts[e.verdict]), /* @__PURE__ */ React3.createElement("span", { className: "ms-status " + e.behavior }, behaviors[e.behavior])), e.n === n && /* @__PURE__ */ React3.createElement(React3.Fragment, null, /* @__PURE__ */ React3.createElement(Explanation, { e, width: game.width }), commentary && /* @__PURE__ */ React3.createElement("p", { className: "ms-ai" }, "DeepSeek　", commentary.text), r.notes.find((x) => x.n === e.n) && /* @__PURE__ */ React3.createElement("p", null, "你的备注　", r.notes.find((x) => x.n === e.n)?.text), /* @__PURE__ */ React3.createElement("button", { className: "tint", onClick: () => jump(e.n, true) }, "再试一次")));
  })), !!cards.length && (!focus || !(focus.lesson.endsWith(r.suggestion) && !r.commentary)) && /* @__PURE__ */ React3.createElement("div", { className: "ms-strip" }, /* @__PURE__ */ React3.createElement(Icon, { name: "stars" }), r.commentary?.suggestion ?? r.suggestion), /* @__PURE__ */ React3.createElement("p", { className: "ms-muted" }, "全局主动开格中，可避免的冒险 ", r.stats.risks, " / ", r.stats.judged, "，未判定", " ", r.stats.unknown, " 次。"))) : /* @__PURE__ */ React3.createElement("p", null, "放弃的对局仅保留操作回放，不计正式成绩。"))));
}

// src/client/records.tsx
var React4 = __toESM(require("react"), 1);

// src/core/metrics.ts
var verified = (e) => !e.conflict && !e.feedback?.ignore && !e.feedback?.correction;

// src/client/records.tsx
var names = { speed: "通关速度", win: "稳定性", risk: "决策质量" };
function value(p, m) {
  return m === "speed" ? p.elapsed : m === "win" ? p.rate : p.risk;
}
var fmt = (n, m) => n === null ? "—" : m === "speed" ? seconds(n) : percent(n);
function PointLink({
  item,
  mode,
  open,
  ended
}) {
  const width = MODES[mode].width;
  return /* @__PURE__ */ React4.createElement("button", { className: "ms-cardlink ms-pointlink", onClick: open }, ended !== void 0 && /* @__PURE__ */ React4.createElement("small", null, date(ended)), /* @__PURE__ */ React4.createElement(HighlightTags, { focus: item.focus }), /* @__PURE__ */ React4.createElement("b", null, "第 ", item.n, " 步 · ", actions[item.action], " ", coord(item.at, width)), /* @__PURE__ */ React4.createElement("span", { className: "ms-muted" }, verdicts[item.verdict], item.safer !== void 0 && "，可先看 " + coord(item.safer, width), item.action === "chord" && item.focus.blastAt !== void 0 && "，引爆 " + coord(item.focus.blastAt, width)), /* @__PURE__ */ React4.createElement(Icon, { name: "arrow", size: 16 }));
}
function PointDetails({ point, mode, jump }) {
  const [expanded, setExpanded] = React4.useState(false);
  const items = point.highlights;
  return /* @__PURE__ */ React4.createElement("section", { className: "ms-pointdetails", "aria-live": "polite" }, /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement("b", null, "本局关键操作 · ", items.length, " 步"), items.length > 3 && /* @__PURE__ */ React4.createElement("button", { onClick: () => setExpanded(!expanded) }, expanded ? "收起" : "查看全部 " + items.length + " 步")), !items.length && /* @__PURE__ */ React4.createElement("small", null, "本局没有冒险成功、长考或踩雷。"), (expanded ? items.toSorted((a, b) => a.n - b.n) : items.slice(0, 3)).map((item) => /* @__PURE__ */ React4.createElement(PointLink, { key: item.n, item, mode, open: () => jump(point.id, item.n) })));
}
function Trends({ api, run, jump, dash }) {
  const [mode, setMode] = React4.useState(dash.rows.find((g) => official(g.status))?.mode ?? "easy");
  const [metric, choose] = React4.useState("speed");
  const [selected, pick] = React4.useState("");
  const [data, setData] = React4.useState();
  React4.useEffect(() => {
    run(async () => setData(await api("growth", {})));
  }, [api, dash.completed, run]);
  const points = (data?.[mode] ?? []).filter((p) => metric !== "speed" || p.elapsed !== null);
  const latest = points.at(-1), point = points.find((p) => p.id === selected) ?? latest;
  const max = metric === "speed" ? points.reduce((m, p) => Math.max(m, p.elapsed, p.median ?? 0), 1) * 1.1 : 1;
  const pending = dash.rows.filter(
    (g) => g.mode === mode && official(g.status) && g.progress.structure !== "done"
  ).length;
  const width = Math.max(580, points.length * 32 + 110);
  const x = (i) => points.length === 1 ? width / 2 : 80 + (width - 120) * i / (points.length - 1);
  const y = (v) => 226 - v / max * 196;
  function path(moving) {
    let line = "", drawing = false;
    points.forEach((p, i) => {
      const v = moving ? p.median : value(p, metric);
      if (v === null) {
        drawing = false;
        return;
      }
      line += (drawing ? " L" : " M") + x(i) + " " + y(v);
      drawing = true;
    });
    return line;
  }
  const mark = point?.marks.find((m) => m.metric === metric);
  const otherGames = mark?.refs.filter((f) => f.game !== point?.id) ?? [];
  const scroller = React4.useRef(null);
  const details = React4.useRef(null);
  function inspect(id) {
    pick(id);
    window.requestAnimationFrame(() => details.current?.scrollIntoView({ block: "nearest" }));
  }
  React4.useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = width;
  }, [mode, metric, width]);
  return /* @__PURE__ */ React4.createElement(React4.Fragment, null, /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement("h2", null, "成长历程"), /* @__PURE__ */ React4.createElement("div", { className: "ms-row" }, /* @__PURE__ */ React4.createElement("span", { className: "ms-muted" }, pending, " 局待复盘"), /* @__PURE__ */ React4.createElement(
    Difficulty,
    {
      value: mode,
      onChange: (m) => {
        if (m) setMode(m);
        pick("");
      }
    }
  ))), /* @__PURE__ */ React4.createElement("div", { className: "ms-tabs" }, Object.keys(names).map((m) => /* @__PURE__ */ React4.createElement(
    "button",
    {
      key: m,
      "aria-pressed": metric === m,
      onClick: () => {
        choose(m);
        pick("");
      }
    },
    names[m]
  ))), /* @__PURE__ */ React4.createElement("p", null, metric === "speed" ? "实线为每场胜局用时，虚线为最近 5 胜中位数。用时越短越好。" : metric === "win" ? "最近 10 局胜率。满 20 局后，比较相邻两个 10 局的窗口。" : "最近 10 局可避免冒险占可判定的主动单格开格的比例，越低越好。无分母时留空。"), !point ? /* @__PURE__ */ React4.createElement(Empty, { icon: "graph" }, !data ? "正在加载…" : metric === "speed" ? "该难度还没有已复盘的胜局。" : "该难度还没有已复盘的对局。") : /* @__PURE__ */ React4.createElement(React4.Fragment, null, /* @__PURE__ */ React4.createElement("div", { className: "ms-box" }, /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement("strong", null, MODES[mode].label, " · ", names[metric]), /* @__PURE__ */ React4.createElement("span", { className: "ms-muted" }, points.length, " ", metric === "speed" ? "胜" : "局", "　点击节点查看依据")), /* @__PURE__ */ React4.createElement("div", { className: "ms-chart", ref: scroller }, /* @__PURE__ */ React4.createElement(
    "svg",
    {
      viewBox: `0 0 ${width} 272`,
      style: { minWidth: width },
      "aria-label": names[metric] + "曲线"
    },
    [0, 0.25, 0.5, 0.75, 1].map((v) => /* @__PURE__ */ React4.createElement("g", { key: v }, /* @__PURE__ */ React4.createElement("path", { d: `M72 ${y(v * max)}H${width - 15}`, stroke: "currentColor", opacity: ".12" }), /* @__PURE__ */ React4.createElement("text", { x: "63", y: y(v * max) + 4, textAnchor: "end" }, fmt(v * max, metric)))),
    metric === "speed" && /* @__PURE__ */ React4.createElement("path", { d: path(true), stroke: "#d8994f", fill: "none", strokeWidth: "2.2", strokeDasharray: "5 5" }),
    /* @__PURE__ */ React4.createElement("path", { d: path(false), stroke: "var(--ms-accent)", fill: "none", strokeWidth: "2.5" }),
    points.map((p, i) => {
      const v = value(p, metric), a = p.marks.find((m) => m.metric === metric), h = v === null ? 244 : y(v);
      return /* @__PURE__ */ React4.createElement(
        "g",
        {
          key: p.id,
          role: "button",
          tabIndex: 0,
          "aria-label": "第 " + (i + 1) + " 局 " + fmt(v, metric),
          "aria-pressed": p === point,
          onClick: () => inspect(p.id),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inspect(p.id);
            }
          },
          className: "ms-point"
        },
        /* @__PURE__ */ React4.createElement("title", null, date(p.ended) + " · " + fmt(v, metric)),
        /* @__PURE__ */ React4.createElement("rect", { x: x(i) - 14, y: "0", width: "28", height: "272", fill: "transparent" }),
        p === point && /* @__PURE__ */ React4.createElement("circle", { cx: x(i), cy: h, r: "11", fill: "var(--ms-accent)", opacity: ".14" }),
        /* @__PURE__ */ React4.createElement(
          "circle",
          {
            cx: x(i),
            cy: h,
            r: p === point ? 6 : 4,
            stroke: "var(--ms-accent)",
            strokeWidth: "2",
            fill: v === null ? "none" : p === point ? "var(--ms-accent)" : "var(--ms-bg)"
          }
        ),
        a && /* @__PURE__ */ React4.createElement(
          "text",
          {
            x: x(i),
            y: h - 14,
            textAnchor: "middle",
            style: { fill: a.better ? "var(--ms-accent)" : "var(--ms-bad)", fontWeight: 700 }
          },
          a.better ? "改善" : "下降"
        ),
        /* @__PURE__ */ React4.createElement("text", { x: x(i), y: "265", textAnchor: "middle" }, i + 1)
      );
    })
  )), /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement("span", null, date(point.ended), "　", /* @__PURE__ */ React4.createElement("b", null, fmt(value(point, metric), metric))), /* @__PURE__ */ React4.createElement("span", null, metric === "speed" ? `速度分 ${point.score}　近期中位数 ${fmt(point.median, metric)}` : metric === "win" ? `${point.wins} 胜 / ${point.losses} 负` : `${point.risks} / ${point.judged}　无法判断 ${point.unknown} 次`), /* @__PURE__ */ React4.createElement("button", { onClick: () => jump(point.id) }, "查看本局复盘", /* @__PURE__ */ React4.createElement(Icon, { name: "arrow", size: 15 }))), /* @__PURE__ */ React4.createElement("div", { ref: details }, /* @__PURE__ */ React4.createElement(PointDetails, { key: point.id, point, mode, jump }))), mark && /* @__PURE__ */ React4.createElement("section", { className: "ms-box" }, /* @__PURE__ */ React4.createElement("h3", null, mark.better ? "改善" : "下降", " ·", " ", metric === "speed" ? percent(Math.abs(mark.delta)) : (Math.abs(mark.delta) * 100).toFixed(1) + " 个百分点"), /* @__PURE__ */ React4.createElement("p", null, "对比此前 ", mark.prior.length, " ", metric === "speed" ? "胜中位数" : "局", " ", fmt(mark.baseline, metric), "，本次样本 ", mark.sample, " 局。", mark.refs.length ? "操作和指标同时出现，不能据此推断原因。" : "原因待确认。"), !!otherGames.length && /* @__PURE__ */ React4.createElement("details", null, /* @__PURE__ */ React4.createElement("summary", null, "窗口内其他对局的关键操作 · ", otherGames.length, " 局"), otherGames.map((f) => /* @__PURE__ */ React4.createElement(
    PointLink,
    {
      key: f.game,
      item: f,
      mode,
      ended: f.ended,
      open: () => jump(f.game, f.n)
    }
  ))))));
}
function ExampleRow({
  x,
  save,
  jump
}) {
  const [editing, edit] = React4.useState(false);
  const [text, set] = React4.useState(x.feedback?.correction ?? "");
  return /* @__PURE__ */ React4.createElement("div", { className: "ms-example" }, /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement(HighlightTags, { focus: x.focus }), /* @__PURE__ */ React4.createElement("b", null, MODES[x.mode].label, " · ", date(x.ended), " · 第 ", x.n, " 步 ", coord(x.at, MODES[x.mode].width)), /* @__PURE__ */ React4.createElement("span", { className: "ms-status " + x.behavior }, x.conflict ? "待核实" : x.feedback?.ignore ? "已忽略" : x.feedback?.correction ? "已纠正" : behaviors[x.behavior])), /* @__PURE__ */ React4.createElement("p", null, actions[x.action], " · ", verdicts[x.verdict], " · ", x.text, "　事后", x.actual, "。影响分 ", x.effect), x.feedback?.correction && /* @__PURE__ */ React4.createElement("p", null, "你的纠正　", x.feedback.correction), /* @__PURE__ */ React4.createElement("div", { className: "ms-row" }, /* @__PURE__ */ React4.createElement("button", { onClick: () => jump(x.game, x.n) }, "查看原步骤"), /* @__PURE__ */ React4.createElement("button", { onClick: () => jump(x.game, x.n, true) }, "再试一次"), /* @__PURE__ */ React4.createElement("button", { onClick: () => edit(!editing) }, "纠正"), /* @__PURE__ */ React4.createElement("button", { onClick: () => save({ ignore: !x.feedback?.ignore }) }, x.feedback?.ignore ? "恢复" : "忽略")), editing && /* @__PURE__ */ React4.createElement("div", { className: "ms-note" }, /* @__PURE__ */ React4.createElement(
    "input",
    {
      "aria-label": "纠正判断",
      placeholder: "说明当时的情况，留空可撤销纠正",
      maxLength: 500,
      value: text,
      onChange: (e) => set(e.target.value)
    }
  ), /* @__PURE__ */ React4.createElement(
    "button",
    {
      onClick: () => {
        save({ correction: text });
        edit(false);
      }
    },
    "保存纠正"
  )));
}
function Memories({ api, run, jump, dash }) {
  const [mode, setMode] = React4.useState("");
  const [topic, choose] = React4.useState(""), [filter, select] = React4.useState("");
  const [data, setData] = React4.useState();
  React4.useEffect(() => {
    run(async () => setData(await api("memory", {})));
  }, [api, dash.completed, run]);
  const shown = data?.entries.flatMap((e) => {
    if (topic && e.topic !== topic) return [];
    const examples = e.examples.filter(
      (x) => (!mode || x.mode === mode) && (!filter || (filter === "check" ? x.conflict : filter === "custom" ? x.feedback?.ignore || x.feedback?.correction : x.behavior === filter && verified(x)))
    );
    return examples.length ? [{ e, examples: examples.reverse() }] : [];
  });
  return /* @__PURE__ */ React4.createElement(React4.Fragment, null, /* @__PURE__ */ React4.createElement("div", { className: "ms-row split" }, /* @__PURE__ */ React4.createElement("h2", null, "长期记忆"), /* @__PURE__ */ React4.createElement("div", { className: "ms-row" }, /* @__PURE__ */ React4.createElement(Difficulty, { value: mode, onChange: setMode, all: true }), /* @__PURE__ */ React4.createElement("select", { "aria-label": "知识点", value: topic, onChange: (e) => choose(e.target.value) }, /* @__PURE__ */ React4.createElement("option", { value: "" }, "全部知识点"), Object.entries(topics).map(([k, v]) => /* @__PURE__ */ React4.createElement("option", { key: k, value: k }, v))), /* @__PURE__ */ React4.createElement("select", { "aria-label": "行为", value: filter, onChange: (e) => select(e.target.value) }, /* @__PURE__ */ React4.createElement("option", { value: "" }, "全部表现"), /* @__PURE__ */ React4.createElement("option", { value: "good" }, "好操作"), /* @__PURE__ */ React4.createElement("option", { value: "improve" }, "待改进"), /* @__PURE__ */ React4.createElement("option", { value: "neutral" }, "中性"), /* @__PURE__ */ React4.createElement("option", { value: "check" }, "待核实"), /* @__PURE__ */ React4.createElement("option", { value: "custom" }, "已纠正或忽略")))), /* @__PURE__ */ React4.createElement("p", null, "只记有判定依据的冒险成功、长考和踩雷。各难度共享知识点，按最近 20 局计算重要性。已纠正或忽略的记录不计入表现。"), !shown?.length ? /* @__PURE__ */ React4.createElement(Empty, { icon: "book" }, !data ? "正在加载…" : data.entries.length ? "暂无匹配记录" : "还没有可提取知识点的关键操作。") : shown.map(({ e, examples }) => {
    const recent = e.recent.slice(-2);
    return /* @__PURE__ */ React4.createElement("details", { key: e.topic, className: "ms-box" }, /* @__PURE__ */ React4.createElement("summary", null, /* @__PURE__ */ React4.createElement("strong", null, topics[e.topic]), "　重要性 ", e.importance, "　·　", e.opportunities, " ", "次机会，", e.good, " 次有依据，", e.improve, " 次待改进", e.neutral ? "，" + e.neutral + " 次中性" : ""), /* @__PURE__ */ React4.createElement("p", null, e.examples.length === 1 ? "目前只观察到这一次。" : "首次 " + date(e.first) + "，最近 " + date(e.last) + "。", e.recentGames ? ` 近期最高影响 ${e.maximum} × 70% ＋ ${e.recentGames} 局加分 ${e.bonus} = ${e.importance}。` : "近期未观察到。"), recent.length > 1 && /* @__PURE__ */ React4.createElement("div", { className: "ms-strip" }, recent.map((x, i) => /* @__PURE__ */ React4.createElement("button", { key: x.id, onClick: () => jump(x.game, x.n) }, i ? "本次" : "上次", " · ", MODES[x.mode].label, " 第 ", x.n, " 步 · ", actions[x.action], " ", coord(x.at, MODES[x.mode].width), " · ", behaviors[x.behavior]))), examples.map((x) => /* @__PURE__ */ React4.createElement(
      ExampleRow,
      {
        key: x.id,
        x,
        jump,
        save: (v) => run(async () => setData(await api("feedback", { id: x.id, ...v })))
      }
    )));
  }));
}

// src/client/style.css
var style_default = ".dms {\n  --ms-ink: #172d34;\n  --ms-muted: #657981;\n  --ms-bg: #fff;\n  --ms-canvas: #f6f9fa;\n  --ms-line: #dbe5e7;\n  --ms-accent: #087c70;\n  --ms-soft: #e5f5f0;\n  --ms-bad: #b3492e;\n  --ms-warm: #fff1e7;\n  --ms-board: #e3eeed;\n  --ms-tile: #a7d5cc;\n  --ms-shadow: #82b9af;\n  --ms-open: #f7fbfb;\n  font:\n    14px/1.55 system-ui,\n    'Microsoft YaHei',\n    sans-serif;\n  color: var(--ms-ink);\n  background: var(--ms-bg);\n  width: 100%;\n  height: 100%;\n  min-height: 0;\n  flex: 1;\n  overflow: auto;\n  container-type: inline-size;\n  isolation: isolate;\n  font-variant-numeric: tabular-nums;\n  scrollbar-width: thin;\n  text-align: left;\n}\nbody[data-ds-dark-theme='true'] .dms,\nbody[data-ds-dark-theme=''] .dms {\n  --ms-ink: #e8f3f4;\n  --ms-muted: #a6b9bf;\n  --ms-bg: #182126;\n  --ms-canvas: #202d32;\n  --ms-line: #36484f;\n  --ms-accent: #60d6bd;\n  --ms-soft: #203e3a;\n  --ms-bad: #ff9978;\n  --ms-warm: #472b24;\n  --ms-board: #263b40;\n  --ms-tile: #528e87;\n  --ms-shadow: #376a65;\n  --ms-open: #1b2b32;\n}\n.dms * {\n  box-sizing: border-box;\n}\n.dms :is(button, select, input) {\n  font: inherit;\n  color: inherit;\n  accent-color: var(--ms-accent);\n  line-height: 1.4;\n}\n.dms button,\n.dms select,\n.dms input:not([type='checkbox'], [type='range']) {\n  border: 1px solid var(--ms-line);\n  padding: 8px 13px;\n  border-radius: 9px;\n  background: var(--ms-bg);\n}\n.dms button {\n  display: inline-flex;\n  justify-content: center;\n  align-items: center;\n  gap: 7px;\n  cursor: pointer;\n  transition:\n    background 0.14s,\n    border-color 0.14s;\n}\n.dms button:enabled:hover,\n.dms select:hover {\n  border-color: var(--ms-accent);\n  color: var(--ms-accent);\n  background: var(--ms-soft);\n}\n.dms button:disabled:not(.ms-cell) {\n  opacity: 0.5;\n  cursor: default;\n}\n.dms :focus-visible {\n  outline: 3px solid #579bec;\n  outline-offset: 2px;\n  z-index: 1;\n}\n.dms button.primary {\n  background: #087c70;\n  border-color: #087c70;\n  color: white;\n  font-weight: 600;\n}\n.dms button.primary:enabled:hover {\n  background: #066256;\n  color: #fff;\n}\n.dms button.tint,\n.dms .selected {\n  background: var(--ms-soft);\n  border-color: transparent;\n  color: var(--ms-accent);\n}\n.dms h2,\n.dms h3,\n.dms p {\n  margin: 0;\n}\n.dms h2 {\n  font-size: 21px;\n  letter-spacing: -0.4px;\n  line-height: 1.3;\n}\n.dms h3 {\n  font-size: 17px;\n}\n.dms p {\n  color: var(--ms-muted);\n  line-height: 1.75;\n  overflow-wrap: anywhere;\n}\n.dms b,\n.dms strong {\n  font-weight: 620;\n}\n.dms small,\n.dms .ms-muted {\n  color: var(--ms-muted);\n  font-size: 13px;\n}\n.dms small {\n  display: block;\n  margin-top: 4px;\n}\n.dms svg {\n  flex-shrink: 0;\n  display: block;\n}\n.dms .ms-head {\n  display: flex;\n  align-items: center;\n  gap: clamp(16px, 4cqw, 56px);\n  padding: var(--dsh-frame-top-clearance, 0px) clamp(16px, 4cqw, 56px) 0;\n  border-bottom: 1px solid var(--ms-line);\n  background: var(--ms-bg);\n  min-height: 72px;\n}\n.dms .ms-brand,\n.dms .ms-head nav,\n.dms .ms-brand i,\n.dms .ms-row,\n.dms .ms-values,\n.dms .ms-values span,\n.dms .ms-tips span,\n.dms .ms-toolbar,\n.dms .ms-strip,\n.dms .ms-tabs,\n.dms .ms-sync,\n.dms .ms-note {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n.dms .ms-brand {\n  font-size: 19px;\n  font-weight: 730;\n  white-space: nowrap;\n}\n.dms .ms-brand i {\n  background: #087c70;\n  color: white;\n  border-radius: 11px;\n  width: 34px;\n  height: 34px;\n  justify-content: center;\n}\n.dms .ms-head nav {\n  align-self: stretch;\n  gap: clamp(12px, 2.4cqw, 34px);\n}\n.dms .ms-head nav button,\n.dms button.ms-exit {\n  border: 0;\n  background: none;\n  color: var(--ms-muted);\n  padding: 0 2px;\n  font-weight: 530;\n  white-space: nowrap;\n}\n.dms .ms-head nav button {\n  border-radius: 0;\n  height: 100%;\n  border-bottom: 3px solid transparent;\n  padding-top: 4px;\n}\n.dms .ms-head nav button.current {\n  border-color: var(--ms-accent);\n  color: var(--ms-accent);\n  font-weight: 680;\n}\n.dms .ms-head nav button:enabled:hover,\n.dms .ms-exit:enabled:hover {\n  background: none;\n  color: var(--ms-accent);\n}\n.dms .ms-head sup {\n  font: 11px system-ui;\n  border-radius: 25px;\n  background: var(--ms-soft);\n  padding: 2px 6px;\n}\n.dms .ms-head .ms-exit {\n  margin-left: auto;\n  font-size: 13px;\n}\n.dms .ms-content {\n  display: flex;\n  flex-direction: column;\n  gap: 20px;\n  margin: auto;\n  width: min(100%, 1190px);\n  padding: clamp(22px, 4.3cqw, 54px) clamp(14px, 4.4cqw, 56px) 50px;\n}\n.dms .ms-row,\n.dms .ms-strip,\n.dms .ms-toolbar,\n.dms .ms-sync,\n.dms .ms-tabs {\n  flex-wrap: wrap;\n}\n.dms .split {\n  justify-content: space-between;\n}\n.dms .ms-play {\n  display: grid;\n  gap: clamp(28px, 5cqw, 70px);\n  align-items: center;\n  justify-content: center;\n  grid-template-columns: minmax(0, 1fr);\n  max-width: 100%;\n  margin: 0 auto;\n  width: 100%;\n}\n.dms .ms-play.easy {\n  max-width: 525px;\n}\n.dms .ms-play.normal {\n  max-width: 680px;\n}\n.dms .ms-play:has(aside) {\n  grid-template-columns: minmax(0, 1fr) minmax(240px, 30%);\n  max-width: 1040px;\n}\n.dms .ms-play.easy:has(aside) {\n  max-width: 897px;\n  grid-template-columns: minmax(0, 490px) minmax(245px, 300px);\n  padding-top: clamp(0px, 4vh, 50px);\n}\n.dms .ms-region,\n.dms .ms-settings,\n.dms .ms-replay,\n.dms .ms-analysis aside {\n  display: flex;\n  flex-direction: column;\n  gap: 17px;\n  min-width: 0;\n}\n.dms .ms-gamebar {\n  justify-content: space-between;\n  gap: 12px;\n}\n.dms .ms-status {\n  color: var(--ms-accent);\n  background: var(--ms-soft);\n  border-radius: 24px;\n  padding: 4px 10px;\n  font-weight: 550;\n  font-size: 12px;\n  white-space: nowrap;\n}\n.dms .ms-status:is(.lost, .improve),\n.dms .alert {\n  color: var(--ms-bad);\n  background: var(--ms-warm);\n}\n.dms .ms-values {\n  font-size: 18px;\n  font-weight: 620;\n  gap: 22px;\n}\n.dms .ms-values span {\n  gap: 7px;\n}\n.dms .ms-values svg {\n  color: var(--ms-accent);\n}\n.dms .ms-surface {\n  position: relative;\n  border: 1px solid var(--ms-line);\n  background: var(--ms-canvas);\n  padding: clamp(7px, 1.5cqw, 20px);\n  border-radius: 20px;\n  box-shadow: 0 5px 18px #15373906;\n}\n.dms .ms-board-wrap {\n  container-type: inline-size;\n  width: 100%;\n  overflow: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n}\n.dms .ms-board {\n  --gap: clamp(2px, 0.55cqw, 4px);\n  --unit: clamp(\n    23px,\n    min(calc((100cqw - 23px) / var(--cols) - var(--gap)), calc((100vh - 300px) / var(--rows) - var(--gap))),\n    var(--max)\n  );\n  display: grid;\n  grid-template-columns: 19px repeat(var(--cols), var(--unit));\n  grid-template-rows: 19px repeat(var(--rows), var(--unit));\n  gap: var(--gap);\n  width: max-content;\n  margin: 0 auto;\n  padding: 1px 2px 3px 0;\n  user-select: none;\n}\n.dms .ms-board > span {\n  font: 550 clamp(10px, calc(var(--unit) * 0.35), 13px)/1 system-ui;\n  color: var(--ms-muted);\n  display: grid;\n  place-items: center;\n}\n.dms .ms-board .ms-cell {\n  appearance: none;\n  display: grid;\n  place-items: center;\n  position: relative;\n  margin: 0;\n  padding: 0;\n  min-width: 0;\n  min-height: 0;\n  border: 0;\n  border-radius: clamp(3px, calc(var(--unit) * 0.13), 7px);\n  font: 750 calc(var(--unit) * 0.54)/1 system-ui;\n  background: var(--ms-open);\n  color: var(--ms-ink);\n  box-shadow: inset 0 0 0 1px var(--ms-line);\n  touch-action: manipulation;\n}\n.dms .ms-board .ms-cell.shut {\n  background: var(--ms-tile);\n  box-shadow:\n    inset 0 -2.5px var(--ms-shadow),\n    inset 0 1px #ffffff54;\n}\n.dms .ms-board .ms-cell.shut:enabled:hover {\n  background: color-mix(in srgb, var(--ms-tile) 72%, white);\n  outline: 2px solid var(--ms-accent);\n  outline-offset: -1px;\n}\n.dms .ms-board .ms-cell:active:enabled {\n  transform: translateY(1px);\n}\n.dms .ms-cell svg {\n  width: calc(var(--unit) * 0.63);\n  height: calc(var(--unit) * 0.63);\n}\n.dms .ms-board .ms-cell.flag {\n  color: #bd4922;\n  background: #ffdbb7;\n  box-shadow: inset 0 -2.5px #edb990;\n}\n.dms .ms-board .ms-cell.blast {\n  background: #dc6140;\n  color: white;\n}\n.dms .ms-board .ms-cell[data-v='1'] {\n  color: #357cd6;\n}\n.dms .ms-board .ms-cell[data-v='2'] {\n  color: #0e9d73;\n}\n.dms .ms-board .ms-cell[data-v='3'] {\n  color: #de6044;\n}\n.dms .ms-board .ms-cell[data-v='4'] {\n  color: #9661cd;\n}\n.dms .ms-board .ms-cell[data-v='5'] {\n  color: #c98513;\n}\n.dms .ms-board .ms-cell.changed {\n  outline: 1px solid var(--ms-accent);\n  outline-offset: -1px;\n}\n.dms .ms-board .ms-cell.clue {\n  outline: 2px solid #5c91e0;\n  outline-offset: -2px;\n}\n.dms .ms-board .ms-cell.alternate {\n  outline: 2px solid #129c67;\n  outline-offset: -2px;\n}\n.dms .ms-board .ms-cell.target {\n  outline: 3px solid #f69236;\n  outline-offset: -2px;\n}\n.dms .ms-cell:disabled {\n  cursor: default;\n  opacity: 1;\n}\n.dms .ms-covered,\n.dms .ms-empty {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex-direction: column;\n  gap: 12px;\n  padding: 30px;\n  color: var(--ms-muted);\n  min-height: 330px;\n}\n.dms .ms-covered {\n  padding-bottom: 90px;\n}\n.dms .ms-covered b {\n  font-size: 20px;\n  color: var(--ms-ink);\n}\n.dms .ms-surface .continue {\n  position: absolute;\n  left: 50%;\n  top: 63%;\n  transform: translateX(-50%);\n}\n.dms .ms-picker,\n.dms .ms-cards {\n  display: grid;\n  gap: 11px;\n}\n.dms .ms-settings > p {\n  margin-top: -9px;\n}\n.dms .ms-picker button {\n  padding: 13px 16px;\n  gap: 16px;\n  justify-content: flex-start;\n  text-align: left;\n  font-size: 16px;\n  border-radius: 13px;\n}\n.dms .ms-picker button.chosen {\n  background: var(--ms-soft);\n  border-color: var(--ms-accent);\n  color: var(--ms-accent);\n}\n.dms .ms-bars {\n  display: flex;\n  gap: 3px;\n  align-items: flex-end;\n  color: var(--ms-accent);\n}\n.dms .ms-bars i {\n  border-radius: 2px;\n  background: currentColor;\n  width: 5px;\n}\n.dms .ms-picker .radio {\n  border: 1px solid var(--ms-line);\n  border-radius: 50%;\n  width: 18px;\n  height: 18px;\n  margin-left: auto;\n  display: grid;\n  place-items: center;\n}\n.dms .chosen .radio {\n  background: #087c70;\n  color: white;\n  border-color: transparent;\n}\n.dms button.ms-large {\n  font-size: 15px;\n  height: 48px;\n  width: 100%;\n  border-radius: 12px;\n  gap: 12px;\n}\n.dms .ms-tips {\n  display: flex;\n  justify-content: center;\n  flex-wrap: wrap;\n  gap: 7px 13px;\n  color: var(--ms-muted);\n  font-size: 13px;\n}\n.dms .ms-tips span {\n  gap: 5px;\n}\n.dms .ms-settings .ms-tips {\n  justify-content: flex-start;\n}\n.dms .ms-remind {\n  color: var(--ms-muted);\n  font-size: 13px;\n}\n.dms .ms-toolbar {\n  justify-content: center;\n  gap: 8px;\n}\n.dms .ms-stats {\n  display: grid;\n  gap: 12px;\n  padding: 12px 0;\n}\n.dms .ms-stats span {\n  display: flex;\n  justify-content: space-between;\n}\n.dms .ms-strip,\n.dms .ms-sync {\n  padding: 12px 16px;\n  background: var(--ms-soft);\n  border-radius: 12px;\n  font-size: 13px;\n  overflow-wrap: anywhere;\n}\n.dms .ms-sync {\n  justify-content: space-between;\n  background: var(--ms-canvas);\n  color: var(--ms-muted);\n}\n.dms .ms-list,\n.dms .ms-box {\n  border: 1px solid var(--ms-line);\n  border-radius: 16px;\n}\n.dms .ms-history {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr auto;\n  align-items: center;\n  padding: 18px 22px;\n  gap: 10px;\n}\n.dms .ms-history + .ms-history,\n.dms .ms-example {\n  border-top: 1px solid var(--ms-line);\n}\n.dms .ms-history .ms-row {\n  justify-content: flex-end;\n}\n.dms .ms-analysis {\n  display: grid;\n  grid-template-columns: minmax(0, 1.18fr) minmax(320px, 1fr);\n  gap: 28px;\n}\n.dms .ms-analysis.hard,\n.dms .ms-analysis:has(.ms-board-wrap button:enabled) {\n  grid-template-columns: minmax(0, 1fr);\n}\n.dms .ms-analysis .ms-region {\n  gap: 13px;\n}\n.dms .ms-analysis input[type='range'] {\n  width: 100%;\n  margin: 0;\n  cursor: pointer;\n}\n.dms .ms-note input {\n  min-width: 60px;\n  flex: 1;\n}\n.dms .ms-note {\n  margin-top: 14px;\n}\n.dms .ms-progress {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 7px;\n  font-size: 12px;\n  color: var(--ms-muted);\n}\n.dms .ms-progress span {\n  border-radius: 6px;\n  background: var(--ms-canvas);\n  padding: 5px 8px;\n}\n.dms .ms-box {\n  padding: 18px 20px;\n  min-width: 0;\n}\n.dms .ms-box p,\n.dms .ms-example p {\n  margin: 10px 0;\n}\n.dms .ms-box p b {\n  color: var(--ms-ink);\n}\n.dms .ms-box button.ms-cardlink {\n  width: 100%;\n  border: none;\n  background: none;\n  justify-content: flex-start;\n  text-align: left;\n  line-height: 1.6;\n  padding: 0;\n  margin: 0 0 10px 0;\n  color: var(--ms-ink);\n}\n.dms .ms-cardlink svg {\n  margin-left: auto;\n}\n.dms .ms-tags,\n.dms .ms-tag {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n}\n.dms .ms-tags,\n.dms .ms-cardlink {\n  flex-wrap: wrap;\n}\n.dms .ms-tag {\n  border-radius: 6px;\n  padding: 4px 8px;\n  font-size: 12px;\n  font-weight: 600;\n  white-space: nowrap;\n  background: var(--ms-soft);\n  color: var(--ms-accent);\n}\n.dms .ms-tag.blast {\n  color: var(--ms-bad);\n  background: var(--ms-warm);\n}\n.dms .ms-tag.slow {\n  color: var(--ms-ink);\n  background: color-mix(in srgb, #699bee 17%, var(--ms-bg));\n}\n.dms .ms-moment.selected {\n  color: var(--ms-ink);\n  border-color: var(--ms-accent);\n  background: color-mix(in srgb, var(--ms-soft) 32%, var(--ms-bg));\n}\n.dms .ms-moment:not(.selected) {\n  padding-block: 12px;\n}\n.dms .ms-moment:not(.selected) strong {\n  font-size: 13px;\n  color: var(--ms-muted);\n  font-weight: 500;\n}\n.dms .ms-pointdetails {\n  border-top: 1px solid var(--ms-line);\n  margin-top: 16px;\n  padding-top: 14px;\n}\n.dms .ms-box button.ms-pointlink {\n  padding: 8px 0;\n  margin: 4px 0 0;\n  gap: 8px 13px;\n}\n.dms .ms-box button.ms-cardlink:hover,\n.dms .ms-ai {\n  color: var(--ms-accent);\n}\n.dms .ms-tabs {\n  gap: 6px;\n}\n.dms .ms-tabs button[aria-pressed='true'] {\n  background: var(--ms-soft);\n  color: var(--ms-accent);\n  border-color: transparent;\n}\n.dms .ms-chart {\n  overflow-x: auto;\n  padding: 15px 0 20px;\n}\n.dms .ms-chart svg {\n  width: 100%;\n  max-height: 366px;\n}\n.dms .ms-chart text {\n  fill: var(--ms-muted);\n  font: 12px system-ui;\n}\n.dms .ms-point,\n.dms summary {\n  cursor: pointer;\n}\n.dms .ms-example {\n  padding: 18px 0 3px;\n  margin-top: 15px;\n}\n.dms .ms-point:hover circle {\n  stroke: var(--ms-bad);\n}\n.dms .ms-strip.alert {\n  background: var(--ms-warm);\n}\n@container (max-width:800px) {\n  .dms .ms-play:has(aside),\n  .dms .ms-analysis {\n    grid-template-columns: minmax(0, 1fr);\n    padding-top: 0;\n    gap: 22px;\n  }\n  .dms .ms-settings {\n    width: 100%;\n    max-width: 600px;\n    margin: auto;\n  }\n  .dms .ms-play.easy .ms-region {\n    width: 100%;\n    max-width: 480px;\n    margin: auto;\n  }\n  .dms .ms-picker {\n    grid-template-columns: repeat(3, 1fr);\n  }\n  .dms .ms-picker button {\n    padding: 10px;\n    gap: 7px;\n  }\n  .dms .ms-picker :is(.ms-bars, .radio),\n  .dms .ms-exit span {\n    display: none;\n  }\n  .dms .ms-head {\n    min-height: 60px;\n  }\n}\n@container (max-width:610px) {\n  .dms .ms-head {\n    gap: 14px;\n    flex-wrap: wrap;\n    padding-top: 12px;\n  }\n  .dms .ms-head nav {\n    order: 3;\n    width: 100%;\n    height: 40px;\n    justify-content: space-between;\n    gap: 5px;\n    font-size: 13px;\n  }\n  .dms .ms-content {\n    gap: 14px;\n    padding-inline: 12px;\n  }\n  .dms .ms-history {\n    grid-template-columns: 1fr 1fr;\n    padding: 12px;\n  }\n  .dms .ms-history .ms-row {\n    flex-wrap: nowrap;\n  }\n  .dms button,\n  .dms select {\n    padding: 7px 9px;\n    font-size: 13px;\n    white-space: nowrap;\n  }\n  .dms .ms-picker small {\n    white-space: normal;\n  }\n  .dms .ms-values {\n    font-size: 16px;\n    gap: 12px;\n  }\n  .dms .ms-box {\n    padding: 13px;\n  }\n  .dms .ms-box button.ms-cardlink {\n    white-space: normal;\n  }\n}\n";

// src/client/index.tsx
var inject = ["slots", "layout", "connection"];
var tabs = ["开始游戏", "对局与复盘", "成长历程", "长期记忆"];
function App({ ctx }) {
  const [dash, setDash] = React5.useState(), [view, display] = React5.useState();
  const [mode, choose] = React5.useState("easy");
  const [pane, setPane] = React5.useState(0), [target, show] = React5.useState();
  const [error, report] = React5.useState(""), [mutating, lock] = React5.useState(false);
  const session = React5.useRef(void 0);
  const live = React5.useRef(void 0);
  const seq = React5.useRef(Promise.resolve());
  const serial = React5.useRef(0);
  const api = React5.useCallback(
    async (method, payload) => {
      const signal = session.current?.signal;
      const r = await ctx.connection.rpc.call(CHANNEL, method, payload, signal);
      signal?.throwIfAborted();
      if (!r.ok) throw new Error(r.error.message || "连接中断，请重试。");
      return r.value;
    },
    [ctx]
  );
  const run = React5.useCallback((task) => {
    report("");
    void task().catch((e) => {
      if (e?.name !== "AbortError") report(e?.message || "连接失败，请刷新");
    });
  }, []);
  function put(v) {
    live.current = v;
    display(v);
  }
  const refresh = React5.useCallback(async () => {
    setDash(await api("status", {}));
  }, [api]);
  const init = React5.useCallback(async () => {
    const d = await api("init", {});
    setDash(d);
    put(d.active);
    choose(d.active?.mode ?? d.rows[0]?.mode ?? "easy");
  }, [api]);
  React5.useEffect(() => {
    const controller = session.current = new AbortController();
    run(init);
    return () => {
      const v = live.current;
      if (v?.status === "running")
        void ctx.connection.rpc.call(CHANNEL, "move", { id: v.id, revision: v.revision, move: { action: "pause" } }).catch(() => {
        });
      controller.abort();
    };
  }, [api, ctx, init, run]);
  React5.useEffect(() => {
    if (!dash?.busy) return;
    const t = window.setTimeout(() => run(refresh), 800);
    return () => window.clearTimeout(t);
  }, [dash, refresh, run]);
  function submit(task) {
    seq.current = seq.current.then(async () => {
      try {
        report("");
        await task();
      } catch (e) {
        if (e.name !== "AbortError") {
          report(e.message);
          const d = await api("status", {}).catch(() => null);
          if (d) {
            setDash(d);
            put(d.active);
          }
        }
      }
    });
  }
  function move(m) {
    const id = live.current?.id;
    submit(async () => {
      const g = live.current;
      if (!g || id !== g.id || !active(g.status)) return;
      const next = await api("move", { id: g.id, revision: g.revision, move: m });
      put(next);
      if (!active(next.status) || m.action === "pause") await refresh();
    });
  }
  function start(mode2, first) {
    if (mutating) return;
    lock(true);
    submit(async () => {
      try {
        const current = live.current;
        const prev = current && active(current.status) ? { previous: current.id, revision: current.revision } : {};
        let game = await api("start", { mode: mode2, ...prev });
        put(game);
        if (first) {
          game = await api("move", { id: game.id, revision: 0, move: first });
          put(game);
        }
        choose(mode2);
        await refresh();
      } finally {
        lock(false);
      }
    });
  }
  function tab(i) {
    if (pane === 3 && i === 0) run(refresh);
    if (pane === 0 && i !== 0 && live.current?.status === "running") move({ action: "pause" });
    if (i === 0 && pane === 0 && view && !active(view.status)) put();
    if (i === 0 && pane !== 0 && !active(live.current?.status ?? "lost")) put();
    setPane(i);
    show(void 0);
  }
  const jump = (id, n, practice) => {
    tab(1);
    show({ id, n, practice, token: ++serial.current });
  };
  function review(id) {
    jump(id);
    run(async () => {
      await api("review", { id });
      await refresh();
    });
  }
  const pending = dash?.rows.filter((r) => official(r.status) && r.progress.structure !== "done").length;
  const failed = dash?.rows.some(
    (r) => official(r.status) && [r.progress.structure, r.progress.model, r.progress.memory, r.progress.growth].includes("error")
  );
  const props = { api, run, jump, dash };
  return /* @__PURE__ */ React5.createElement("div", { className: "dms" }, /* @__PURE__ */ React5.createElement("style", null, style_default), /* @__PURE__ */ React5.createElement("header", { className: "ms-head" }, /* @__PURE__ */ React5.createElement("span", { className: "ms-brand" }, /* @__PURE__ */ React5.createElement("i", null, /* @__PURE__ */ React5.createElement(Icon, { name: "mine", size: 21 })), "扫雷"), /* @__PURE__ */ React5.createElement("nav", null, tabs.map((t, i) => /* @__PURE__ */ React5.createElement("button", { className: i === pane ? "current" : "", key: t, onClick: () => tab(i) }, t, i === 1 && !!pending && /* @__PURE__ */ React5.createElement("sup", null, pending)))), /* @__PURE__ */ React5.createElement("button", { className: "ms-exit", onClick: () => ctx.layout.selectPanel(null), title: "返回聊天" }, /* @__PURE__ */ React5.createElement(Icon, { name: "back", size: 16 }), /* @__PURE__ */ React5.createElement("span", null, "返回聊天"))), /* @__PURE__ */ React5.createElement("main", { className: "ms-content", key: pane + ":" + (target?.token ?? 0) }, error && /* @__PURE__ */ React5.createElement("div", { role: "alert", className: "ms-strip alert" }, error, /* @__PURE__ */ React5.createElement("button", { onClick: () => run(init) }, "刷新")), !dash ? /* @__PURE__ */ React5.createElement(Empty, { icon: "board" }, "正在读取棋盘…") : /* @__PURE__ */ React5.createElement(React5.Fragment, null, dash.warnings.map((w) => /* @__PURE__ */ React5.createElement("div", { key: w, className: "ms-strip alert" }, w)), !target?.practice && (dash.busy > 0 || dash.pending > 0 && (pane !== 0 || !view || active(view.status))) && /* @__PURE__ */ React5.createElement("div", { className: "ms-sync" }, dash.busy ? `正在补齐复盘 · ${dash.completed} / ${dash.total}` : `${dash.pending} 局待处理${failed ? "　部分步骤待重试，已完成的记录会保留。" : ""}`, !dash.busy && /* @__PURE__ */ React5.createElement("button", { onClick: () => run(async () => setDash(await api("retry", {}))) }, "重试未完成项")), dash.practice && pane === 0 && /* @__PURE__ */ React5.createElement("button", { className: "tint", onClick: () => jump(dash.practice.game, dash.practice.n, true) }, "继续对话练习"), pane === 0 && /* @__PURE__ */ React5.createElement(
    Play,
    {
      dash,
      view,
      mode,
      setMode: (m) => {
        choose(m);
        put();
      },
      move,
      start,
      review,
      remind: (enabled) => run(async () => {
        await api("reminder", { enabled });
        await refresh();
      })
    }
  ), pane === 1 && (target ? /* @__PURE__ */ React5.createElement(
    ReplayPage,
    {
      api,
      target,
      progress: dash.rows.find((g) => g.id === target.id)?.progress,
      run,
      back: () => show(void 0),
      refresh
    }
  ) : /* @__PURE__ */ React5.createElement(History, { dash, show: jump, review, back: () => tab(0) })), pane === 2 && /* @__PURE__ */ React5.createElement(Trends, { ...props }), pane === 3 && /* @__PURE__ */ React5.createElement(Memories, { ...props }))));
}
function apply(ctx) {
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      { name: "sidebar.panellist", id: PANEL, order: 8, label: () => "扫雷" },
      ({ size = 18 }) => /* @__PURE__ */ React5.createElement(Icon, { name: "mine", size })
    )
  );
  ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: PANEL }, () => /* @__PURE__ */ React5.createElement(App, { ctx })));
}
return module.exports; }});
