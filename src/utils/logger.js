// src/utils/logger.js

// ── ANSI color codes (no external deps) ────────────────────────────────────
const C = {
  reset:     "\x1b[0m",
  bold:      "\x1b[1m",
  dim:       "\x1b[2m",

  // foreground
  white:     "\x1b[97m",
  gray:      "\x1b[90m",
  cyan:      "\x1b[96m",
  blue:      "\x1b[94m",
  green:     "\x1b[92m",
  yellow:    "\x1b[93m",
  red:       "\x1b[91m",
  magenta:   "\x1b[95m",
  orange:    "\x1b[38;5;208m",

  // background
  bgBlue:    "\x1b[44m",
  bgGreen:   "\x1b[42m",
  bgRed:     "\x1b[41m",
  bgYellow:  "\x1b[43m",
  bgMagenta: "\x1b[45m",
  bgCyan:    "\x1b[46m",
  bgGray:    "\x1b[100m",
};

// ── Helpers ─────────────────────────────────────────────────────────────────
const ts    = () => `${C.dim}${C.gray}${new Date().toISOString()}${C.reset}`;
const badge = (bg, fg, text) => `${bg}${fg}${C.bold} ${text} ${C.reset}`;
const scope = (s) => `${C.bold}${C.cyan}[${s}]${C.reset}`;

// ── Step counter for progress numbering ────────────────────────────────────
let _step = 0;
const nextStep = () => `${C.bold}${C.magenta}(${++_step})${C.reset}`;
export const resetSteps = () => { _step = 0; };

// ── Public logger ───────────────────────────────────────────────────────────
export const logger = {

  /** Blue  — general info */
  info(sc, msg) {
    console.log(`${ts()} ${badge(C.bgBlue, C.white, "INFO")} ${scope(sc)} ${C.white}${msg}${C.reset}`);
  },

  /** Green — success / completed step */
  success(sc, msg) {
    console.log(`${ts()} ${badge(C.bgGreen, C.white, " OK ")} ${scope(sc)} ${C.green}${msg}${C.reset}`);
  },

  /** Yellow — warnings */
  warn(sc, msg) {
    console.warn(`${ts()} ${badge(C.bgYellow, C.white, "WARN")} ${scope(sc)} ${C.yellow}${msg}${C.reset}`);
  },

  /** Red — errors */
  error(sc, msg) {
    console.error(`${ts()} ${badge(C.bgRed, C.white, "ERR!")} ${scope(sc)} ${C.red}${msg}${C.reset}`);
  },

  /** Magenta — numbered progress step */
  step(sc, msg) {
    console.log(`${ts()} ${badge(C.bgMagenta, C.white, "STEP")} ${nextStep()} ${scope(sc)} ${C.magenta}${msg}${C.reset}`);
  },

  /** Cyan — DB operations */
  db(sc, msg) {
    console.log(`${ts()} ${badge(C.bgCyan, C.white, " DB ")} ${scope(sc)} ${C.cyan}${msg}${C.reset}`);
  },

  /** Orange — tunnel-specific events */
  tunnel(sc, msg) {
    console.log(`${ts()} ${badge("\x1b[48;5;208m", C.white, "TUNL")} ${scope(sc)} ${C.orange}${msg}${C.reset}`);
  },

  /** Dim gray — verbose/debug */
  debug(sc, msg) {
    console.log(`${ts()} ${badge(C.bgGray, C.white, " DBG")} ${scope(sc)} ${C.gray}${msg}${C.reset}`);
  },

  /** Plain divider line */
  divider(label = "") {
    const line = "─".repeat(68);
    if (label) {
      const pad = Math.max(0, Math.floor((68 - label.length - 2) / 2));
      const dashes = "─".repeat(pad);
      console.log(`\n${C.dim}${C.gray}${dashes} ${C.reset}${C.bold}${C.white}${label}${C.reset}${C.dim}${C.gray} ${dashes}${C.reset}`);
    } else {
      console.log(`${C.dim}${C.gray}${line}${C.reset}`);
    }
  },

  /** Banner printed at startup */
  banner(ports, tunnelName) {
    const w = 68;
    const bar  = `${C.bold}${C.blue}${"█".repeat(w)}${C.reset}`;
    const line = (txt) => {
      const pad = Math.max(0, w - txt.replace(/\x1b\[[0-9;]*m/g, "").length - 2);
      console.log(`${C.bold}${C.blue}█${C.reset} ${txt}${" ".repeat(pad)}${C.bold}${C.blue}█${C.reset}`);
    };
    console.log(`\n${bar}`);
    line(`${C.bold}${C.white}🚇  TUNNEL MANAGER${C.reset}`);
    line(`${C.gray}Ports  : ${C.cyan}${ports.join("  ")}${C.reset}`);
    line(`${C.gray}Tunnel : ${C.cyan}${tunnelName ?? "(temporary — random URL)"}${C.reset}`);
    line(`${C.gray}Started: ${C.white}${new Date().toLocaleString()}${C.reset}`);
    console.log(bar + "\n");
  },
};
