
/**
 * 
 * @param {number} frequency 
 * @param {number} duration 
 * @param {number} volume 
 * @param {OscillatorType} type 
 */
function beep(frequency = 200, duration = 200, volume = 0.5, type = "sine") {
  const ctx = new AudioContext();

  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;               // "sine", "square", "sawtooth", "triangle"
  oscillator.frequency.value = frequency; // Hz
  gain.gain.value = volume;             // 0 to 1

  oscillator.connect(gain);
  gain.connect(ctx.destination);

  oscillator.start();
  oscillator.stop(ctx.currentTime + duration / 1000);

  oscillator.onended = () => ctx.close();
}

function playSounds() {
	beep();
	beep(80, 150);
	beep(90, 500, 0.3, "square");
}