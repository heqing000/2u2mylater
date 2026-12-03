(() => {
  const feed = document.getElementById("webcam-feed");
  const shell = document.getElementById("webcam-shell");
  const visionUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32";
  const modelUrl = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
  const compactCapture = compactScene.matches;
  const captureWidth = compactCapture ? 256 : 320;
  const captureHeight = compactCapture ? 192 : 240;
  const idleScanInterval = compactCapture ? 145 : 95;
  const gpuIdleScanInterval = compactCapture ? 95 : 62;
  const gpuTrackingInterval = compactCapture ? 46 : 30;
  const cpuWorkerTrackingInterval = compactCapture ? 58 : 40;
  const mainTrackingInterval = compactCapture ? 150 : 80;
  const fistHold = 210;
  const palmDeadZone = 0.004;
  const palmLandmarks = [0, 5, 9, 13, 17];
  let active = null;

  function stopCamera() {
    const session = active;
    active = null;
    photoSphere.handAim = null;
    if (session) {
      if (session.useVideoFrames) feed.cancelVideoFrameCallback(session.frame);
      else cancelAnimationFrame(session.frame);
      clearTimeout(session.frameTimeout);
      session.stream?.getTracks().forEach((track) => track.stop());
      session.recognizer?.close();
      closeWorker(session);
    }
    feed.srcObject = null;
    shell.hidden = true;
  }

  async function loadRecognizer(visionUrl, modelUrl, delegate) {
    const { FilesetResolver, GestureRecognizer } = await import(visionUrl + "/vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks(visionUrl + "/wasm");
    return GestureRecognizer.createFromOptions(files, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      ...(typeof document === "undefined" ? { canvas: new OffscreenCanvas(320, 240) } : {}),
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  function gestureWorker() {
    let recognizer;
    self.onmessage = async ({ data }) => {
      if (data.type === "init") {
        try {
          recognizer = await loadRecognizer(data.visionUrl, data.modelUrl, data.delegate);
          if (data.delegate === "GPU") {
            // Compile the GPU pipeline while the camera starts so the first gesture can use it.
            const canvas = new OffscreenCanvas(320, 240);
            canvas.getContext("2d").fillRect(0, 0, canvas.width, canvas.height);
            const frame = canvas.transferToImageBitmap();
            try {
              recognizer.recognizeForVideo(frame, 0);
            } finally {
              frame.close();
            }
          }
          self.postMessage({ type: "ready" });
        } catch {
          self.postMessage({ type: "failed" });
        }
        return;
      }
      try {
        const result = recognizer.recognizeForVideo(data.frame, data.now);
        self.postMessage({ type: "result", result, now: data.now });
      } catch {
        self.postMessage({ type: "failed" });
      } finally {
        data.frame.close?.();
      }
    };
  }

  function closeWorker(session) {
    session.worker?.terminate();
    if (session.workerUrl) URL.revokeObjectURL(session.workerUrl);
    session.worker = null;
    session.workerUrl = null;
    session.workerDelegate = null;
    session.workerReady = false;
    session.busy = false;
    session.gpuCapture = null;
  }

  function canScan() {
    return isTreeLit && !document.hidden && !modalEl.classList.contains("open");
  }

  async function loadMainRecognizer(session) {
    try {
      const recognizer = await loadRecognizer(visionUrl, modelUrl, "CPU");
      if (active === session) session.recognizer = recognizer;
      else recognizer.close();
    } catch (error) {
      if (active === session) console.warn("Webcam gesture recognition:", error);
    }
  }

  function fallbackFromWorker(session) {
    if (active !== session || !session.worker) return;
    const usedGpu = session.workerDelegate === "GPU";
    closeWorker(session);
    if (usedGpu) void startRecognizer(session, "CPU");
    else void loadMainRecognizer(session);
  }

  function startWorker(session, delegate) {
    const source = loadRecognizer.toString() + "\n(" + gestureWorker.toString() + ")();";
    session.workerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    const worker = session.worker = new Worker(session.workerUrl);
    session.workerDelegate = delegate;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Gesture worker timed out")), 6500);
      const fail = () => {
        if (worker !== session.worker) return;
        clearTimeout(timeout);
        if (session.workerReady) fallbackFromWorker(session);
        else reject(new Error("Gesture worker unavailable"));
      };
      worker.onerror = fail;
      worker.onmessage = ({ data }) => {
        if (active !== session || worker !== session.worker) return;
        if (data.type === "ready") {
          clearTimeout(timeout);
          session.workerReady = true;
          resolve();
        } else if (data.type === "failed") {
          fail();
        } else if (data.type === "result") {
          session.busy = false;
          if (canScan() && data.now >= session.discardBefore && performance.now() - data.now < 350) {
            takeGesture(session, data.result, data.now);
          }
        }
      };
      worker.postMessage({ type: "init", visionUrl, modelUrl, delegate });
    });
  }

  async function startRecognizer(session, preferred = "GPU") {
    if (typeof Worker === "function" && typeof OffscreenCanvas === "function" &&
        typeof createImageBitmap === "function") {
      for (const delegate of preferred === "GPU" ? ["GPU", "CPU"] : ["CPU"]) {
        if (active !== session) return;
        try {
          await startWorker(session, delegate);
          return;
        } catch {
          closeWorker(session);
        }
      }
    }
    if (active === session) await loadMainRecognizer(session);
  }

  function captureGpuFrame(session) {
    const scale = Math.min(1, captureWidth / feed.videoWidth, captureHeight / feed.videoHeight);
    const width = Math.max(1, Math.round(feed.videoWidth * scale));
    const height = Math.max(1, Math.round(feed.videoHeight * scale));
    session.gpuCapture ??= new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    const capture = session.gpuCapture;
    if (capture.canvas.width !== width || capture.canvas.height !== height) {
      capture.canvas.width = width;
      capture.canvas.height = height;
    }
    // A CPU-backed frame avoids sharing the camera's video texture with the worker's WebGL context.
    capture.drawImage(feed, 0, 0, width, height);
    return capture.getImageData(0, 0, width, height);
  }

  async function submitFrame(session, now) {
    const worker = session.worker;
    let frame;
    session.busy = true;
    try {
      if (session.workerDelegate === "GPU") {
        frame = captureGpuFrame(session);
        worker.postMessage({ type: "frame", frame, now }, [frame.data.buffer]);
        return;
      }
      frame = await createImageBitmap(feed);
      if (active === session && worker === session.worker) {
        worker.postMessage({ type: "frame", frame, now }, [frame]);
        return;
      }
    } catch {
      if (worker === session.worker) fallbackFromWorker(session);
    }
    frame?.close?.();
  }

  function distance3d(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  }

  function isFist(hand, label) {
    if (label === "Closed_Fist") return true;
    if (label && label !== "None") return false;
    // A pinch can curl several fingers, so require all four fingers curled into the palm.
    return [8, 12, 16, 20].every((tip) => (
      distance3d(hand[tip], hand[0]) < distance3d(hand[tip - 2], hand[0]) &&
      distance3d(hand[tip], hand[tip - 3]) < distance3d(hand[tip - 2], hand[tip - 3]) * 1.55
    ));
  }

  function isOpenPalm(hand, label, pinchRatio) {
    if (label === "Open_Palm") return true;
    if ((label && label !== "None") || pinchRatio < 0.42) return false;
    return [5, 9, 13, 17].every((base) => {
      const tip = hand[base + 3];
      const fingerLength = distance3d(hand[base], hand[base + 1]) +
        distance3d(hand[base + 1], hand[base + 2]) + distance3d(hand[base + 2], tip);
      return distance3d(hand[base], tip) > fingerLength * 0.87 &&
        distance3d(hand[0], tip) > distance3d(hand[0], hand[base]) * 1.35;
    });
  }

  function releasePinch(session, now) {
    if (!session.photoFocusLocked) return;
    photoSphere.focusHeld = false;
    if (photoSphere.focusIndex >= 0) photoSphere.focusUntil = now + 900;
    session.photoFocusLocked = false;
  }

  function palmCenter(hand) {
    let sumX = 0, sumY = 0;
    for (const index of palmLandmarks) {
      sumX += hand[index].x;
      sumY += hand[index].y;
    }
    return { x: 1 - sumX / palmLandmarks.length, y: sumY / palmLandmarks.length };
  }

  function trackPalm(session, { x, y }, now) {
    let track = session.handTrack;
    if (!track || track !== photoSphere.handAim || now > track.validUntil ||
        Math.hypot(x - track.rawX, y - track.rawY) > 0.32) {
      track = {
        x, y, yaw: photoSphere.rotationY, pitch: photoSphere.rotationX,
        yawRate: 0, pitchRate: 0, sampleInterval: session.scanInterval,
      };
      session.handTrack = track;
    } else {
      const dx = x - track.x;
      const dy = y - track.y;
      const travel = Math.hypot(dx, dy);
      const interval = Math.max(24, now - track.seenAt);
      track.sampleInterval += (interval - track.sampleInterval) * 0.25;
      if (travel > palmDeadZone) {
        const speed = travel / interval;
        const smoothingBase = Math.max(45, Math.min(62, 36 + track.sampleInterval * 0.34));
        const smoothing = smoothingBase / (1 + Math.min(2.4, speed * 1800));
        const filter = (1 - Math.exp(-interval / smoothing)) * (1 - palmDeadZone / travel);
        const stepX = dx * filter;
        const stepY = dy * filter;
        track.x += stepX;
        track.y += stepY;
        const yawStep = stepX * 5.4;
        const pitch = clampSpherePitch(track.pitch + stepY * 3.7);
        track.yaw += yawStep;
        const rateWeight = 1 - Math.exp(-interval / 45);
        track.yawRate += (yawStep / interval - track.yawRate) * rateWeight;
        track.pitchRate += ((pitch - track.pitch) / interval - track.pitchRate) * rateWeight;
        track.pitch = pitch;
      } else {
        track.yawRate *= 0.3;
        track.pitchRate *= 0.3;
      }
    }
    track.rawX = x;
    track.rawY = y;
    track.seenAt = now;
    track.receivedAt = Math.max(performance.now(), now);
    track.validUntil = track.receivedAt + Math.max(255, track.sampleInterval * 2.2 + 35);
    photoSphere.handAim = track;
  }

  function takeGesture(session, result, now) {
    const hands = result.landmarks || [];
    const labels = hands.map((_, index) => {
      const category = result.gestures?.[index]?.[0];
      return category?.score >= 0.5 ? category.categoryName : "";
    });
    const pinchRatios = hands.map((hand) => distance3d(hand[4], hand[8]) / (distance3d(hand[0], hand[9]) || 1));
    const openPalms = hands.map((hand, index) => isOpenPalm(hand, labels[index], pinchRatios[index]));
    const palmIndex = openPalms.indexOf(true);
    const hasOpenPalm = palmIndex >= 0;
    const bothOpenPalms = hands.length === 2 && openPalms.every(Boolean);
    const fists = hands.map((hand, index) => isFist(hand, labels[index]));
    const hasFist = fists.includes(true);
    if (hasFist) {
      if (now - session.lastFistAt > Math.max(245, session.scanInterval * 1.8)) session.fistSince = null;
      session.lastFistAt = now;
      session.fistSince ??= now;
      if (now - session.fistSince >= fistHold && returnToTree(now)) {
        session.openPalmSince = null;
        session.bothOpenSince = null;
        session.handTrack = null;
        session.pinches.clear();
        releasePinch(session, now);
        session.waitForPalmRelease = hasOpenPalm;
        return;
      }
    } else {
      session.fistSince = null;
    }
    if (session.waitForPalmRelease && hasOpenPalm) return;
    session.waitForPalmRelease = false;

    if (hasOpenPalm && !hasFist) {
      if (session.openPalmSince === null) session.openPalmSince = now;
      if (now - session.openPalmSince >= 110) activatePhotoSphere();
    } else {
      session.openPalmSince = null;
    }

    if (bothOpenPalms && photoSphere.target > 0) {
      if (session.bothOpenSince === null) session.bothOpenSince = now;
      if (now - session.bothOpenSince >= 260 && !session.bothOpenLatched) {
        session.bothOpenLatched = startHandBurst(now);
      }
    } else {
      session.bothOpenSince = null;
      if (!bothOpenPalms) session.bothOpenLatched = false;
    }

    const seenHands = new Set();
    hands.forEach((hand, index) => {
      const key = result.handedness?.[index]?.[0]?.categoryName || String(index);
      seenHands.add(key);
      const previous = session.pinches.get(key);
      const pinchThreshold = previous ? 0.34 : 0.18;
      const pinching =
        pinchRatios[index] <= pinchThreshold &&
        !openPalms[index] &&
        !fists[index] &&
        !bothOpenPalms;
      if (!pinching) {
        session.pinches.delete(key);
        return;
      }
      let state = previous;
      if (!state) {
        state = { since: now, active: false };
        session.pinches.set(key, state);
      }
      if (!state.active && now - state.since >= 90) {
        state.active = true;
      }
    });
    for (const key of session.pinches.keys()) {
      if (!seenHands.has(key)) session.pinches.delete(key);
    }

    const activePinch = Array.from(session.pinches.values()).some((state) => state.active);
    if (activePinch && photoSphere.target > 0) {
      photoSphere.focusHeld = true;
      if (!session.photoFocusLocked) {
        if (photoSphere.displayIndex < 0 || photoSphere.focusProgress < 0.015) {
          focusNextPhoto();
        } else if (photoSphere.focusIndex < 0) {
          photoSphere.focusIndex = photoSphere.displayIndex;
        }
        session.photoFocusLocked = true;
      }
    } else if (!activePinch) {
      releasePinch(session, now);
    }

    if (photoSphere.target === 0 || photoSphere.dragId !== null ||
        photoSphere.focusIndex >= 0 || handBurst) {
      session.handTrack = null;
      photoSphere.handAim = null;
      return;
    }

    const track = session.handTrack;
    if (!track || track.validUntil < now) {
      if (hasOpenPalm) trackPalm(session, palmCenter(hands[palmIndex]), now);
      return;
    }

    // Keep following the same landmarks through an uncertain label or a brief second hand.
    let nearest = null;
    let nearestDistance = 0.23;
    hands.forEach((hand, index) => {
      const label = labels[index];
      if (fists[index] || (label && label !== "None" && label !== "Open_Palm")) return;
      const key = result.handedness?.[index]?.[0]?.categoryName || String(index);
      if (session.pinches.has(key)) return;
      const palm = palmCenter(hand);
      const distance = Math.hypot(palm.x - track.rawX, palm.y - track.rawY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = palm;
      }
    });
    if (nearest) trackPalm(session, nearest, now);
  }

  function scheduleScan(session) {
    if (session.useVideoFrames) {
      session.frame = feed.requestVideoFrameCallback((now, frame) => {
        clearTimeout(session.frameTimeout);
        scanHand(session, now, frame.mediaTime);
      });
      // Some browsers stop delivering frame callbacks for the hidden preview.
      session.frameTimeout = setTimeout(() => {
        if (active !== session) return;
        feed.cancelVideoFrameCallback(session.frame);
        session.useVideoFrames = false;
        scheduleScan(session);
      }, 300);
    } else {
      session.frame = requestAnimationFrame((now) => scanHand(session, now, feed.currentTime));
    }
  }

  function scanHand(session, now, videoTime) {
    if (active !== session) return;
    const tracking = photoSphere.target === 1 && session.handTrack?.validUntil >= now;
    const usesGpu = session.workerReady && session.workerDelegate === "GPU";
    const workerInterval = usesGpu ? gpuTrackingInterval : cpuWorkerTrackingInterval;
    const trackingInterval = session.workerReady ? workerInterval : mainTrackingInterval;
    const baseInterval = tracking ? trackingInterval : usesGpu ? gpuIdleScanInterval : idleScanInterval;
    // The worker already allows only one frame in flight. Leave time for painting on the main-thread fallback.
    const mainLoadInterval = compactCapture ? Math.min(390, session.scanCost * 7) : Math.min(200, session.scanCost * 5.5);
    session.scanInterval = session.workerReady ? baseInterval : Math.max(baseInterval, mainLoadInterval);
    if (!canScan()) {
      session.discardBefore = now;
      session.openPalmSince = null;
      session.bothOpenSince = null;
      session.bothOpenLatched = false;
      session.fistSince = null;
      session.waitForPalmRelease = false;
      session.handTrack = null;
      photoSphere.handAim = null;
      session.pinches.clear();
      releasePinch(session, now);
    } else if (!session.recognizerStarted) {
      session.recognizerStarted = true;
      void startRecognizer(session);
    } else if (session.busy && now - session.lastScan > 1400) {
      fallbackFromWorker(session);
    } else if (
      !session.busy && (session.workerReady || session.recognizer) &&
      feed.readyState >= 2 &&
      videoTime !== session.videoTime &&
      now - session.lastScan >= session.scanInterval - 3
    ) {
      session.videoTime = videoTime;
      session.lastScan = now;
      if (session.workerReady) {
        void submitFrame(session, now);
      } else {
        try {
          const started = performance.now();
          const result = session.recognizer.recognizeForVideo(feed, now);
          session.scanCost += (performance.now() - started - session.scanCost) * 0.25;
          takeGesture(session, result, now);
        } catch (error) {
          stopCamera();
          console.warn("Webcam gesture recognition:", error);
          return;
        }
      }
    }
    scheduleScan(session);
  }

  async function startCamera() {
    if (active || !navigator.mediaDevices?.getUserMedia) return;
    const session = {
      pinches: new Map(),
      openPalmSince: null,
      bothOpenSince: null,
      bothOpenLatched: false,
      fistSince: null,
      lastFistAt: -Infinity,
      waitForPalmRelease: false,
      photoFocusLocked: false,
      videoTime: -1,
      discardBefore: 0,
      lastScan: -idleScanInterval,
      scanInterval: idleScanInterval,
      scanCost: 0,
      handTrack: null,
      recognizerStarted: false,
      useVideoFrames: typeof feed.requestVideoFrameCallback === "function" &&
        typeof feed.cancelVideoFrameCallback === "function",
    };
    active = session;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: captureWidth, max: compactCapture ? 320 : 480 },
          height: { ideal: captureHeight, max: compactCapture ? 240 : 360 },
          frameRate: { ideal: compactCapture ? 18 : 30, max: compactCapture ? 20 : 30 },
        },
      });
      if (active !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => {
        if (active === session) stopCamera();
      }));
      feed.srcObject = stream;
      shell.hidden = false;
      await feed.play();
      if (!compactCapture && active === session) {
        session.recognizerStarted = true;
        await startRecognizer(session);
      }
      if (active !== session) return;
      scheduleScan(session);
    } catch (error) {
      if (active !== session) return;
      console.warn("Webcam setup:", error);
      if (session.stream) {
        // Keep the requested camera preview visible if only gesture assets fail to load.
        session.recognizer?.close();
        session.recognizer = null;
        return;
      }
      stopCamera();
      if (error.name === "NotAllowedError") {
        navigator.permissions?.query({ name: "camera" }).then((permission) => {
          const grant = () => {
            if (permission.state !== "granted") return;
            permission.removeEventListener("change", grant);
            startCamera();
          };
          permission.addEventListener("change", grant);
          window.addEventListener("pagehide", () => permission.removeEventListener("change", grant), { once: true });
        }).catch(() => {});
      }
    }
  }

  startCamera();
  window.addEventListener("pagehide", stopCamera);
})();
