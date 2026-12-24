import { InputHandler } from "./input.js";
import { DashHunterGame } from "./game.js";

const canvas = document.getElementById("game-canvas");
const scoreEl = document.getElementById("score-value");
const dashEl = document.getElementById("dash-status");
const dashBarFill = document.getElementById("dash-bar-fill");

const input = new InputHandler();
const game = new DashHunterGame(canvas, input, { scoreEl, dashEl, dashBarFill });

game.start();
