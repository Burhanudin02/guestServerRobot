// renderer.js - Shared functionality for all pages

// import { PorcupineWorkerFactory, BuiltInKeyword } from "@picovoice/porcupine-web";

class IdleTimer {
  constructor(timeout, idleCallback, activeCallback) {
    this.timeout = timeout;
    this.idleCallback = idleCallback;
    this.activeCallback = activeCallback;
    this.timer = null;
    this.isFirstRun = true; // Track first run
    this.setupEvents();
    // Don't start timer immediately on first run
    if (!this.isFirstRun) {
      this.resetTimer();
    }
  }

  resetTimer() {
    clearTimeout(this.timer);
    
    // On first reset after initial setup, start the timer
    if (this.isFirstRun) {
      this.isFirstRun = false;
      return;
    }
    
    this.timer = setTimeout(() => {
      if (this.idleCallback) this.idleCallback();
    }, this.timeout);
    
    // Notify main process if needed
    if (window.electronAPI?.resetIdleTimer) {
      window.electronAPI.resetIdleTimer();
    }
  }

  setupEvents() {
    const handleActivity = () => {
      // On first activity, start the timer
      if (this.isFirstRun) {
        this.isFirstRun = false;
        this.resetTimer();
      } else {
        this.resetTimer();
      }
      
      if (this.activeCallback) {
        this.activeCallback();
      }
    };

    document.addEventListener('mousemove', handleActivity);
    document.addEventListener('keydown', handleActivity);
    document.addEventListener('click', handleActivity);
    document.addEventListener('touchstart', handleActivity);
  }
}

// Initialize idle timer with default callbacks
function initializeIdleTimer(timeout = 100000) {
  const idleCallback = () => {
    if (!window.location.href.includes('idle.html')) {
      window.location.href = 'idle.html';
    }
  };

  const activeCallback = () => {
    if (window.location.href.includes('idle.html')) {
      window.location.href = 'index.html';
    }
  };

  return new IdleTimer(timeout, idleCallback, activeCallback);
}

// Export functions if using modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { IdleTimer, initializeIdleTimer };
}

//async function startWakewordDetection() {
//  try {
//    const porcupineWorker = await PorcupineWorkerFactory.create(
//      {
//        keyword: BuiltInKeyword.ALEXA,
//        start: true
//      },
//      () => {
 //       console.log("Wakeword detected!");

        // 🔔 Send IPC to preload/main
//        window.electronAPI?.sendWakewordDetected?.();
 //     }
  //  );

  //  console.log("Wakeword detection started");
 // } catch (error) {
  //  console.error("Porcupine init failed", error);
 // }
//}

// Call this on DOM ready
window.addEventListener("DOMContentLoaded", () => {
  initializeIdleTimer();
  //artWakewordDetection();
});

window.electronAPI.onWakewordDetected(() => {
  window.location.href = 'number3.html';
});
