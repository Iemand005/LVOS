// Paint: pixel-friendly drawing canvas with pen input support.
console.log('paint.js loaded');
Loader.onVulpOS(function (os) {
	console.log('onVulpOS', !!os, !!os && !!os.graphics);
	if (!os || !os.graphics) return;

	os.graphics.whenReady(function (graphics) {
		console.log('whenReady', !!graphics, typeof graphics.Graphics2D);
		var Graphics2D = graphics.Graphics2D;
		if (typeof Graphics2D !== "function") return;
		console.log('Graphics2D ok');

		console.log('creating paint');
		var paint = new Graphics2D("paint-canvas", "2d");
		console.log('paint ok', !!paint.canvas);
		var canvas = paint.canvas;
		if (!canvas) return;
		canvas.style.display = "block";
		canvas.style.width = "100%";
		canvas.style.height = "100%";
		canvas.style.touchAction = "none";

		var ctx = paint.ctx;
		var BG = "#ffff00";

		var tool = "pencil";
		var color = "#000000";
		var size = 4;
		var pixelMode = true;
		var drawing = false;
		var last = null;
		var shapeStart = null;
		var shapeSnapshot = null;

		function dpr() { return window.devicePixelRatio || 1; }

		function cssSize() {
			return { w: canvas.clientWidth || 300, h: canvas.clientHeight || 150 };
		}

		function resetSurface() {
			try {
			var s = cssSize();
			try { console.log('resetSurface', s.w, s.h, canvas.width, canvas.height); } catch (e) {}
			if (s.w < 1 || s.h < 1) return;
			var oldW = canvas.width;
			var oldH = canvas.height;
			var tmp = null;
			if (oldW > 0 && oldH > 0) {
				tmp = document.createElement("canvas");
				tmp.width = oldW;
				tmp.height = oldH;
				tmp.getContext("2d").drawImage(canvas, 0, 0);
			}
			paint.resize(s.w, s.h);
			ctx = paint.ctx;
			ctx.imageSmoothingEnabled = false;
			ctx.fillStyle = BG;
			ctx.fillRect(0, 0, s.w, s.h);
			if (tmp) {
				ctx.imageSmoothingEnabled = false;
				ctx.drawImage(tmp, 0, 0, oldW, oldH, 0, 0, s.w, s.h);
			}
			} catch (e) { console.error('resetSurface error', e && e.message); }
		}

		function posFromEvent(e) {
			var rect = canvas.getBoundingClientRect();
			var pressure = (typeof e.pressure === "number" && e.pressure > 0) ? e.pressure : 0.5;
			return { x: e.clientX - rect.left, y: e.clientY - rect.top, pressure: pressure, pointerType: e.pointerType || "mouse" };
		}

		function brushWidth(p, multiplier) {
			multiplier = multiplier || 1;
			var w = size * multiplier * (tool === "brush" ? 1.6 : 1);
			if (p && p.pointerType === "pen") w *= (0.5 + p.pressure);
			if (pixelMode) w = Math.max(1, Math.round(w));
			return Math.max(1, w);
		}

		function drawDot(p, erase) {
			var w = brushWidth(p);
			ctx.fillStyle = erase ? BG : color;
			var x = pixelMode ? Math.floor(p.x) : p.x - w / 2;
			var y = pixelMode ? Math.floor(p.y) : p.y - w / 2;
			ctx.fillRect(x, y, w, w);
		}

		function strokeTo(p, erase) {
			if (!last) { drawDot(p, erase); last = p; return; }
			ctx.strokeStyle = erase ? BG : color;
			ctx.lineWidth = brushWidth(p);
			ctx.lineCap = pixelMode ? "butt" : "round";
			ctx.lineJoin = pixelMode ? "miter" : "round";
			ctx.beginPath();
			ctx.moveTo(last.x, last.y);
			ctx.lineTo(p.x, p.y);
			ctx.stroke();
			last = p;
		}

		function floodFill(sx, sy, fillColor) {
			var s = cssSize();
			var r = dpr();
			var bx = Math.floor(sx * r);
			var by = Math.floor(sy * r);
			var w = canvas.width;
			var h = canvas.height;
			if (bx < 0 || by < 0 || bx >= w || by >= h) return;
			var img = ctx.getImageData(0, 0, w, h);
			var data = img.data;
			var i0 = (by * w + bx) * 4;
			var target = [data[i0], data[i0 + 1], data[i0 + 2], data[i0 + 3]];
			// parse fill color
			var tmp = document.createElement("canvas");
			tmp.width = tmp.height = 1;
			var tctx = tmp.getContext("2d");
			tctx.fillStyle = fillColor;
			tctx.fillRect(0, 0, 1, 1);
			var fc = tctx.getImageData(0, 0, 1, 1).data;
			if (target[0] === fc[0] && target[1] === fc[1] && target[2] === fc[2] && target[3] === fc[3]) return;

			var stack = [[bx, by]];
			while (stack.length) {
				var pt = stack.pop();
				var x = pt[0], y = pt[1];
				if (x < 0 || y < 0 || x >= w || y >= h) continue;
				var idx = (y * w + x) * 4;
				if (data[idx] !== target[0] || data[idx + 1] !== target[1] || data[idx + 2] !== target[2] || data[idx + 3] !== target[3]) continue;
				data[idx] = fc[0]; data[idx + 1] = fc[1]; data[idx + 2] = fc[2]; data[idx + 3] = fc[3];
				stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
			}
			ctx.putImageData(img, 0, 0);
		}

		function pickColor(p) {
			var s = cssSize();
			var r = dpr();
			var bx = Math.floor(p.x * r);
			var by = Math.floor(p.y * r);
			var w = canvas.width, h = canvas.height;
			if (bx < 0 || by < 0 || bx >= w || by >= h) return;
			var img = ctx.getImageData(bx, by, 1, 1).data;
			color = "rgb(" + img[0] + "," + img[1] + "," + img[2] + ")";
			var input = document.getElementById("paint-color");
			if (input) {
				// convert to hex
				var hex = "#" + [img[0], img[1], img[2]].map(function (v) { return v.toString(16).padStart(2, "0"); }).join("");
				input.value = hex;
				color = hex;
			}
		}

		function drawShapePreview(p) {
			if (!shapeSnapshot) return;
			ctx.putImageData(shapeSnapshot, 0, 0);
			ctx.strokeStyle = color;
			ctx.fillStyle = color;
			ctx.lineWidth = size;
			ctx.lineCap = "round";
			var x0 = shapeStart.x, y0 = shapeStart.y;
			if (tool === "line") {
				ctx.beginPath();
				ctx.moveTo(x0, y0);
				ctx.lineTo(p.x, p.y);
				ctx.stroke();
			} else if (tool === "rect") {
				ctx.strokeRect(Math.min(x0, p.x), Math.min(y0, p.y), Math.abs(p.x - x0), Math.abs(p.y - y0));
			} else if (tool === "circle") {
				var rx = (p.x - x0) / 2, ry = (p.y - y0) / 2;
				var cx = x0 + rx, cy = y0 + ry;
				ctx.beginPath();
				ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
				ctx.stroke();
			}
		}

		function onPointerDown(e) {
			if (e.button !== undefined && e.button !== 0) return;
			canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
			var p = posFromEvent(e);
			if (tool === "fill") { floodFill(p.x, p.y, color); return; }
			if (tool === "eyedropper") { pickColor(p); return; }
			if (tool === "clear") { resetSurface(); return; }
			if (tool === "line" || tool === "rect" || tool === "circle") {
				drawing = true;
				shapeStart = p;
				try { shapeSnapshot = ctx.getImageData(0, 0, canvas.width, canvas.height); } catch (err) { shapeSnapshot = null; }
				return;
			}
			drawing = true;
			last = p;
			drawDot(p, tool === "eraser");
		}

		function onPointerMove(e) {
			if (!drawing) return;
			var p = posFromEvent(e);
			if (tool === "line" || tool === "rect" || tool === "circle") {
				drawShapePreview(p);
				return;
			}
			strokeTo(p, tool === "eraser");
		}

		function onPointerUp(e) {
			if (!drawing) return;
			drawing = false;
			if (tool === "line" || tool === "rect" || tool === "circle") {
				var p = posFromEvent(e);
				drawShapePreview(p);
				shapeStart = null;
				shapeSnapshot = null;
			}
			last = null;
		}

		canvas.addEventListener("pointerdown", onPointerDown);
		canvas.addEventListener("pointermove", onPointerMove);
		canvas.addEventListener("pointerup", onPointerUp);
		canvas.addEventListener("pointercancel", onPointerUp);
		canvas.addEventListener("pointerleave", function (e) { if (drawing && (tool === "pencil" || tool === "brush" || tool === "eraser")) onPointerUp(e); });

		// Toolbar wiring
		var toolbar = document.getElementById("paint-toolbar");
		if (toolbar) {
			toolbar.addEventListener("click", function (e) {
				var btn = e.target && e.target.closest ? e.target.closest("button[data-tool]") : null;
				if (btn) {
					tool = btn.getAttribute("data-tool");
					var buttons = toolbar.querySelectorAll("button[data-tool]");
					for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
				}
			});
		}
		var colorInput = document.getElementById("paint-color");
		if (colorInput) {
			colorInput.addEventListener("input", function () { color = colorInput.value; });
			color = colorInput.value || color;
		}
		var sizeInput = document.getElementById("paint-size");
		if (sizeInput) {
			sizeInput.addEventListener("input", function () { size = parseInt(sizeInput.value, 10) || 1; });
			size = parseInt(sizeInput.value, 10) || size;
		}
		var pixelInput = document.getElementById("paint-pixel");
		if (pixelInput) {
			pixelInput.addEventListener("change", function () { pixelMode = !!pixelInput.checked; });
			pixelMode = !!pixelInput.checked;
		}
		var saveBtn = document.getElementById("paint-save");
		if (saveBtn) {
			saveBtn.addEventListener("click", function () {
				try { paint.downloadCanvas("paint.png"); } catch (err) {}
				if (os && os.fs && typeof os.fs.write === "function") {
					try {
						var dataUrl = paint.getDataUrl("png");
						os.fs.write("/home/Paint.png", dataUrl, {}, function () {});
					} catch (err) {}
				}
			});
		}

		window.addEventListener("resize", resetSurface);
		console.log('about to rAF');
		requestAnimationFrame(function(){ console.log('rAF fired'); resetSurface(); });
		if (window.ResizeObserver) {
			var ro = new ResizeObserver(resetSurface);
			ro.observe(canvas);
		}
	});
});