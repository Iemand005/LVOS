
    //              Minesweeper!              \\
   //       Lasse Lauwerys © 23/12/2023        \\
  //   Original game by Microsoft Corporation   \\

"use strict";

var width = 12, height = 13,
	quickReveal = true;

var icons = { // Quick configuration of the signs used in game. These particular emojis were tested by me and confirmed working on Windows 7 and up.
		bomb: "💣",
		exploded: "💥",
		correct: "✔",
		flag: "🚩",
		alive: "😃",
		scared: "😮",
		dead: "😵",
		won: "😁",
		unknown: "❓",
		none: ""
	},

	/** @type {Tile[][]} */
	tileGrid = new Array(height),
	/** @type {Tile[]} */
	tiles = new Array(height*width),
	mutationObserver = new MutationObserver(function(){ sendDesiredSize(); });

/**
 * @param {Minesweeper} minesweeper
 * @param {HTMLButtonElement} button
 * @param {number} x
 * @param {number} y
 * @param {boolean} [mine]
 */
function Tile(minesweeper, button, x, y, mine){
	this.disable = this.toggleDisabled.bind(this, false);
	this.enable = this.toggleDisabled.bind(this, true);
	this.mine = mine || false;
	/** @type {HTMLButtonElement | null} */
	this.button = button;
	this.flagged = 0;
	this.position = { x: x, y: y };
	this.revealed = false;
	this.mousedown = false;
	this.minesweeper = minesweeper;
}

Tile.prototype.generate = function() { // This generates the mines, the algorithm can also be modified to generate a specified amount of mines instead of random.
	this.mine = 1 === Math.round(Math.random() * 0.6);
};

Tile.prototype.reveal = function() {
	if (!this.button) return;
	if (this.revealed) return 0;
	if (!minesweeper.gameStarted) {
		minesweeper.gameStarted = true;
		activateTimer();
	}
	this.revealed = true;
	var remaining = this.minesweeper.countRemainingFields(), neighbours = this.getNeighbours(), neighbourCount = this.countNeighbouringMines(), classes = this.button.classList;

	classes.add("revealed");
	this.disable();
	if (!this.mine) {
		if (remaining === 0) gameOver(true);
		this.button.textContent = neighbourCount.toString();
		classes.add("n" + neighbourCount);
	} else {
		this.button.textContent = !minesweeper.isGameWon ? icons.exploded : icons.correct;
		if (!minesweeper.isGameWon) gameOver();
	}
	console.log("Neighbours: ", neighbours);
	if (neighbourCount === 0) for (var neighbour in neighbours) if (neighbours[neighbour]) neighbours[neighbour].reveal();
	return neighbourCount;
};

Tile.prototype.getNeighbours = function() {
	var neighbours = [];
	for (var i = 0; i < 9; i++) {
		var x = this.position.x + (i % 3) - 1, y = this.position.y + Math.floor((i / 3) - 1);
		if((!(x === this.position.x && y === this.position.y)) && tileGrid[y] && tileGrid[y][x]) neighbours.push(tileGrid[y][x]);
	}
	return neighbours;
};
/** @param {Tile[]} [neighbors] */
Tile.prototype.countNeighbouringMines = function(neighbors) { return this.getNeighbouringMines(neighbors).length; };
/** @param {Tile[]} [neighbors] */
Tile.prototype.getNeighbouringMines = function(neighbors) { return this.iterateNeighbours(neighbors, function(neighbour){ return neighbour.mine; }); };

/**
 * @param {Tile[] | undefined} neighbors
 * @param {(neighbour:Tile)=>boolean} filter
 */
Tile.prototype.iterateNeighbours = function(neighbors, filter) { return (neighbors || this.getNeighbours()).filter(filter); };
Tile.prototype.getFlaggedNeighbouringMines = function(/**@type {Tile[]}*/neighbors) { return this.iterateNeighbours(neighbors, function(neighbour){ return neighbour.flagged === 1; }); };
Tile.prototype.countFlaggedNeighbouringMines = function(/**@type {Tile[]}*/neighbors) { return this.getFlaggedNeighbouringMines(neighbors).length; };
Tile.prototype.getUnflaggedNeighbouringMines = function(/**@type {Tile[]}*/neighbors) { return this.iterateNeighbours(neighbors, function(neighbour){ return neighbour.flagged !== 1; }); };
Tile.prototype.toggleDisabled = function(/**@type {boolean}*/enabled) { if (this.button) if (enabled === null || (this.button.hasAttribute("disabled") === enabled)) this.button.toggleAttribute("disabled"); };
/** @param {boolean} [enabled] */
Tile.prototype.toggleFlag = function(enabled) {
	if (this.revealed || !this.button) return;
	this.flagged = typeof enabled === "undefined" ? (this.flagged + 1) % 3 : enabled ? 3 : 0;
	this.button.textContent = this.flagged ? this.flagged === 1 ? (setBombCount(--minesweeper.bombCount), icons.flag) : (setBombCount(++minesweeper.bombCount), icons.unknown) : icons.none;
};
Tile.prototype.disableVisual = function() { if (this.button) this.button.classList.remove("active"); };
Tile.prototype.enableVisual = function() { if (this.isClickAllowed && this.mousedown && this.button) this.button.classList.add("active"); };
Tile.prototype.quickReveal = function() {
	if (quickReveal) {
		var neighbours = this.getNeighbours();
		if (this.countFlaggedNeighbouringMines(neighbours) === this.countNeighbouringMines(neighbours)) this.getUnflaggedNeighbouringMines(neighbours).forEach(function(neighbour) { neighbour.reveal(); });
	}
};

Object.defineProperty(Tile.prototype, "isClickAllowed", {
	get: function() { return this.flagged !== 1; }
});

function Minesweeper() {
	this.isGameOver = false,
	this.isGameWon = false,
	this.gameStarted = false;

	this.timerInterval = 0,
	this.bombCount = 0;
}

Minesweeper.prototype.startGame = function () {
	this.isGameWon = false;
	this.isGameOver = false;
	this.gameStarted = false;
	stopTimer(true);
	setEmoji();
	var table = document.querySelector("table");
	if (!table) return;
	var self = this;
	while (table.firstChild) table.removeChild(table.firstChild); // Clear the table
	for (var y = 0; y < height; y++) {
		tileGrid[y] = [];
		var row = table.appendChild(document.createElement("tr"));
		for (var x = 0; x < width; x++) (function(x, y) {
			var id = x + (y*width);
			var button = document.createElement("button");
			button.id = id.toString();
			var tile = tileGrid[y][x] = tiles[id] = new Tile(self, button, x, y);
			row.appendChild(document.createElement("td")).appendChild(button);

			button.classList.add("mine");
			tile.generate();

			button.onmouseover = tile.enableVisual.bind(tile);
			button.onmouseout = tile.disableVisual.bind(tile);
			button.ondblclick = function () { alert("hey"); };

			button.onmousedown = function(ev){
				if(!self.isGameOver) setEmoji(icons.scared);
				if(!tile.isClickAllowed) ev.preventDefault();
				(tile.mousedown = !ev.button) && tile.enableVisual();
			};

			button.onmouseup = function(){
				tile.mousedown = false;
				tile.disableVisual();
			};

			button.onclick = function(ev){
				if(ev.button === 0 && tile.isClickAllowed){
					var neighbours = tile.reveal();
					if(!tile.mine && typeof neighbours !== "undefined") button.textContent = neighbours.toString();
					else gameOver();
				} else ev.preventDefault();
			};

			button.oncontextmenu = function(ev){
				ev.preventDefault();
				tile.toggleFlag();
			};
		})(x, y);
	}

	setBombCount(this.bombCount = this.countBombs());
};

function sendDesiredSize(){
	try {
		var form = document.querySelector("form");
		if (!form) return;
		// LVMessenger.broadcastToParent("window-size", {width: form.offsetWidth, height: form.offsetHeight}, "minesweeper"); // Broken tooth 23/08/2026.
	} catch(ex) {
		console.error("Failed to post desired size", ex);
	}
}

LVMessenger.onHostBeingLVOS(function () {
	console.log("My host is VulpOS!!");
});

/** @param {MouseEvent} ev */
function quickRevealEvent(ev) {
	var element = document.elementFromPoint(ev.clientX, ev.clientY);
	if (element) {
		var tile = tiles[parseInt(element.firstChild? element.children[0].id: element.id)];
		if(tile && tile.flagged!==1) tile.quickReveal();
	}
}

Minesweeper.prototype.quickRevealEvent = quickRevealEvent;
/**
 * @param {number} start
 * @param {number} end
 */
function randomNumberBetween(start, end) {
	return (Math.random()*(end - start)) + start;
}
/** @param {boolean} [won] */
function gameOver(won) {
	if (minesweeper.isGameOver) return;
	minesweeper.isGameWon = won || false;
	minesweeper.isGameOver = true;
	setBombCount(0);
	tiles.forEach(function(tile){ tile.reveal(); });
	setEmoji();
	minesweeper.gameStarted = false;
	stopTimer();
}
/** @param {string} [emoji] */
function setEmoji(emoji) {
	var thing = document.querySelector("div");
	if (!thing) return;
	var button = thing.querySelector("button");
	if (button) button.textContent=minesweeper.isGameOver?minesweeper.isGameWon?icons.won:icons.dead:emoji?emoji:icons.alive;
}

Minesweeper.prototype.countBombs = function() { return tiles.filter(function(tile){ return tile.mine; }).length; };
Minesweeper.prototype.countRemainingFields = function() { return tiles.filter(function(tile){ return !tile.mine && !tile.revealed; }).length; };

function activateTimer() {
	var timer = 0;
	minesweeper.timerInterval = window.setInterval(function() {
		setTimeDisplay(++timer);
	}, 1000);
}
/**
 * @param {HTMLElement | null} element
 * @returns {element is OdometerDisplay}
 */
function isOdometerDisplay(element) {
	if (typeof OdometerDisplay !== "undefined") return element instanceof OdometerDisplay;
}
/**
 * @param {number} value
 * @param {string} id
 */
function setDisplayValue(value, id) {
	var display = document.getElementById(id);
	if (isOdometerDisplay(display)) {
		display.value = value;
		return;
	}
	var valueStr = value.toString();
	while (valueStr.length < 3) valueStr = "0" + valueStr;
	if (display) display.textContent = valueStr;
}
function initDisplay(id) {
	var display = document.getElementById(id);
	if (isOdometerDisplay(display)) {
		display.init(3);
	}
}
function initDisplays() {
	initDisplay("bomb-count");
	initDisplay("timer");
}
/** @param {number} count */
function setBombCount(count) { setDisplayValue(count, "bomb-count"); }
/** @param {number} time */
function setTimeDisplay(time) { setDisplayValue(time, "timer"); }
/** @param {boolean} [reset] */
function stopTimer(reset) {
	if (reset) setTimeDisplay(0);
	if (minesweeper.timerInterval) window.clearInterval(minesweeper.timerInterval);
	minesweeper.timerInterval = 0;
}

var minesweeper = new Minesweeper();

try {
	window.onmessage = sendDesiredSize;

	mutationObserver.observe(document.body, {childList: true});

} catch(ex) {
	console.log(ex);
}

stopTimer(true);


function load() {
	var form = document.querySelector("form");
	if (form) form.addEventListener("submit", function (ev) { ev.preventDefault(); }, false );
	var button = document.querySelector("button");
	if (button) button.onclick = function () { minesweeper.startGame(); };

	document.body.ondblclick = quickRevealEvent;
	document.ondblclick = quickRevealEvent;
	var table = document.querySelector("table");
	(table || document).onmousedown = setEmoji.bind(null, !minesweeper.isGameOver?icons.scared:icons.dead);
	document.onmouseup = function(ev) {
		ev.preventDefault();
		if(!minesweeper.isGameOver) setEmoji(icons.alive);
		tiles.forEach(function(tile){ tile.mousedown = false; });
		return false;
	};

	initDisplays();

	minesweeper.startGame();
}

window.addEventListener("DOMContentLoaded", load, false);

	// suppress spellchecking
// noinspection SpellCheckingInspection

/**\
\ * \    LL          aa       SSSSSSS   SSSSSSS  eeeeeee      ====       222222       0000      222222    666666
 \ * \   LL         aaaa     SS        SS        ee         // cccc \\    22    22    00    00   22    22  66
  | * |  LL        aa  aa     SSSSSS    SSSSSS   eeee      || cc     ||       222    00      00      222    666666
 / * /   LL       aaaaaaaa         SS        SS  ee         \\ cccc //      22        00    00     22      66    66
/ * /    LLLLLL  aa      aa  SSSSSSS   SSSSSSS   eeeeeee      ====      22222222      0000     22222222   666666
\**/
