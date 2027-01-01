Loader.onVulpOS(os => {
	const button = document.getElementById("notify-button");

	if (button) button.onclick = () => {
		os.pushNotification("ihiyar", "nots")
	}
});

function notify() {

}