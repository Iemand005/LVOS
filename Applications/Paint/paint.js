// Paint gets the live OS object the same way Settings does, then waits for the
// shared WebGraphics library to publish Graphics2D on os.graphics.
Loader.onVulpOS(function (os) {
	if (!os || !os.graphics) return;

	os.graphics.whenReady(function (graphics) {
		var Graphics2D = graphics.Graphics2D;
		if (typeof Graphics2D !== "function") return;

		// The constructor comes from the parent OS document, so let it create the
		// canvas there and adopt it into this app window.
		var paint = new Graphics2D();
		var canvas = paint.canvas;
		canvas.id = "paint-canvas";
		canvas.style.display = "block";
		canvas.style.width = "100%";
		canvas.style.height = "100%";
		document.body.appendChild(canvas);

		function render() {
			var width = canvas.clientWidth || 300;
			var height = canvas.clientHeight || 150;
			paint.resize(width, height);
			paint.ctx.fillStyle = "#ffff00";
			paint.ctx.fillRect(0, 0, width, height);
		}

		window.addEventListener("resize", render);
		requestAnimationFrame(render);
	});
});
