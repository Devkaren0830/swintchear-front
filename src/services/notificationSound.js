// src/services/notificationSound.js

let audioContextInstance = null;

// Función para reproducir un sonido de notificación musical usando Web Audio API
export const playNotificationSound = () => {
  try {
    if (audioContextInstance && audioContextInstance.state !== "closed") {
      audioContextInstance.close();
      audioContextInstance = null;
    }
    
    audioContextInstance = new (
      window.AudioContext || window.webkitAudioContext
    )();
    const now = audioContextInstance.currentTime;

    // Primera nota: Do (523.25 Hz) - nota más baja y fuerte
    const osc1 = audioContextInstance.createOscillator();
    const gain1 = audioContextInstance.createGain();
    osc1.connect(gain1);
    gain1.connect(audioContextInstance.destination);

    osc1.frequency.value = 523.25;
    osc1.type = "sine";
    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    osc1.start(now);
    osc1.stop(now + 0.3);

    // Segunda nota: Mi (659.25 Hz) - nota más aguda
    setTimeout(() => {
      const osc2 = audioContextInstance.createOscillator();
      const gain2 = audioContextInstance.createGain();
      osc2.connect(gain2);
      gain2.connect(audioContextInstance.destination);

      osc2.frequency.value = 659.25;
      osc2.type = "sine";
      gain2.gain.setValueAtTime(0.25, audioContextInstance.currentTime);
      gain2.gain.exponentialRampToValueAtTime(
        0.01,
        audioContextInstance.currentTime + 0.4,
      );

      osc2.start(audioContextInstance.currentTime);
      osc2.stop(audioContextInstance.currentTime + 0.4);
      
      // Cleanup after oscillators complete
      setTimeout(() => {
        if (audioContextInstance && audioContextInstance.state !== "closed") {
          audioContextInstance.close();
          audioContextInstance = null;
        }
      }, 500);
    }, 150);
  } catch (error) {
    console.log("No se pudo reproducir el sonido de notificación:", error);
    if (audioContextInstance && audioContextInstance.state !== "closed") {
      audioContextInstance.close();
      audioContextInstance = null;
    }
  }
};
