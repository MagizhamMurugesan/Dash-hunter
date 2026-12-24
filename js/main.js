import { InputHandler } from "./input.js";
import { DashHunterGame } from "./game.js";

const canvas = document.getElementById("game-canvas");
const ui = {
  levelEl: document.getElementById("level-value"),
  timerEl: document.getElementById("timer-value"),
  healthEl: document.getElementById("health-value"),
  scoreEl: document.getElementById("score-value"),
  defeatedEl: document.getElementById("defeated-value"),
  remainingEl: document.getElementById("remaining-value"),
  dashEl: document.getElementById("dash-status"),
  dashBarFill: document.getElementById("dash-bar-fill"),
  overlayActions: document.getElementById("overlay-actions"),
  nextLevelBtn: document.getElementById("next-level-btn"),
  restartBtn: document.getElementById("restart-btn"),
};

const input = new InputHandler();
const game = new DashHunterGame(canvas, input, ui);

game.start();
