// Live selfie check for host verification — ported from the selfie-verification demo.
// In-browser head-turn liveness: the camera watches the head move in real time and the
// check passes only when the person looks straight, turns left AND right past the required
// angle, and comes back to centre, all in one continuous take. A still photo can't turn,
// so it can't pass. Everything runs on the device: face tracking loads from a public CDN,
// the video never leaves the browser, and the captured frames are kept in memory only
// (shown back to the host, never uploaded).
//
// Honest limit, stated in the UI: this proves a LIVE person was in front of the camera.
// It does NOT check that the face matches the ID photo, and it does NOT check that the
// ID is genuine. That matching is the next layer (Smile ID etc.).
import { useCallback, useEffect, useRef, useState } from 'react';

const FACE_MESH_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/face_mesh.js';
const FACE_MESH_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/';

let faceMeshLoad = null;
function loadFaceMesh() {
  if (typeof window !== 'undefined' && window.FaceMesh) return Promise.resolve();
  if (!faceMeshLoad) {
    faceMeshLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = FACE_MESH_URL;
      s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => reject(new Error('cdn'));
      document.head.appendChild(s);
    });
  }
  return faceMeshLoad;
}

const STEP_LABELS = {
  center: { strong: 'Look straight', span: 'Put your face inside the tall oval and hold still.' },
  left: { strong: 'Turn left', span: 'Easy turn to your left. Small and slow is enough.' },
  right: { strong: 'Turn right', span: 'Easy turn to your right. Small and slow is enough.' },
  center2: { strong: 'Back to centre', span: 'Face the camera again — this is the frame we keep.' },
};
const BASE_STEPS = [
  { id: 'center', title: 'Look straight at the camera', sub: 'Put your face inside the tall oval. Too close or too far? We will tell you.', arrow: '', hold: 850, test: (m) => m.centered && m.sizeOk && Math.abs(m.yaw) < 14 },
  { id: 'left', title: 'Turn your head left', sub: 'Easy turn left, like checking beside you. Hold when the oval turns green.', arrow: '←  Turn left', hold: 500, test: (m) => m.yaw > 20 },
  { id: 'right', title: 'Now turn your head right', sub: 'Easy turn right, past centre. Hold when the oval turns green.', arrow: 'Turn right  →', hold: 500, test: (m) => m.yaw < -20 },
  { id: 'center2', title: 'Back to centre', sub: 'Face the camera again and hold still — smile if you like, this frame is your selfie.', arrow: '', hold: 850, test: (m) => m.centered && m.sizeOk && Math.abs(m.yaw) < 14 },
];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export default function LivenessCheck({ onPassed, onError }) {
  const videoRef = useRef(null);
  const faceMeshRef = useRef(null);
  const streamRef = useRef(null);
  const stateRef = useRef({ running: false, sending: false, stepIndex: -1, holdStart: 0, smoothYaw: 0, smoothPitch: 0, startedAt: 0, captures: {}, completedTimes: {} });
  const savedRef = useRef(false);
  const [phase, setPhase] = useState('idle'); // idle | starting | running | passed | error
  const [error, setError] = useState(null); // { title, msg }
  const [info, setInfo] = useState('');
  const [stepIndex, setStepIndex] = useState(-1);
  const [steps, setSteps] = useState(BASE_STEPS);
  const [completed, setCompleted] = useState({});
  const [yaw, setYaw] = useState(null);
  const [hint, setHint] = useState('');
  const [holdPct, setHoldPct] = useState(0);
  const [oval, setOval] = useState('warn');
  const [result, setResult] = useState(null); // { at, secs, photo, thumbs }
  const [big, setBig] = useState('Ready when you are');
  const [sub, setSub] = useState('Tap start, allow camera access, then do each movement slowly. The whole check takes about 10 seconds.');

  const stopCamera = useCallback((keepResult) => {
    const st = stateRef.current;
    st.running = false;
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    if (!keepResult) {
      st.stepIndex = -1; st.holdStart = 0;
      setStepIndex(-1); setYaw(null); setHoldPct(0); setOval('warn'); setHint('');
      setBig('Ready when you are');
      setSub('Tap start, allow camera access, then do each movement slowly. The whole check takes about 10 seconds.');
      setPhase('idle');
    }
  }, []);

  useEffect(() => () => stopCamera(false), [stopCamera]);

  const capture = useCallback((label) => {
    try {
      const video = videoRef.current;
      if (!video || !video.videoWidth) return null;
      const w = 540, h = 675, c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      const vw = video.videoWidth, vh = video.videoHeight, target = w / h, src = vw / vh;
      let sw, sh, sx, sy;
      if (src > target) { sh = vh; sw = vh * target; sx = (vw - sw) / 2; sy = 0; } else { sw = vw; sh = vw / target; sx = 0; sy = (vh - sh) / 2; }
      ctx.translate(w, 0); ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
      const url = c.toDataURL('image/jpeg', 0.88);
      stateRef.current.captures[label] = url;
      return url;
    } catch { return null; }
  }, []);

  const finish = useCallback(() => {
    const st = stateRef.current;
    st.stepIndex = -2;
    setStepIndex(-2);
    const finalUrl = capture('center') || st.captures.left || '';
    const secs = Math.max(1, Math.round((performance.now() - st.startedAt) / 1000));
    const at = new Date().toISOString();
    setBig('That’s it — you passed');
    setSub('Every movement was done live, in order, in one take. Your camera has been stopped.');
    setOval('good');
    setHint('');
    setResult({
      at, secs,
      photo: finalUrl,
      thumbs: [['center', 'Back to centre'], ['left', 'Turned left'], ['right', 'Turned right']]
        .filter(([k]) => st.captures[k]).map(([k, label]) => ({ label, url: st.captures[k] })),
    });
    setPhase('passed');
    stopCamera(true);
    if (!savedRef.current) {
      savedRef.current = true;
      onPassed({ at });
    }
  }, [capture, onPassed, stopCamera]);

  const applyStep = useCallback((i, list) => {
    const step = list[i];
    setBig(step.title);
    setSub(step.sub);
    setStepIndex(i);
  }, []);

  const onResults = useCallback((results) => {
    const st = stateRef.current;
    if (!st.running) return;
    setInfo('');
    const now = performance.now();
    if (!results.multiFaceLandmarks || !results.multiFaceLandmarks.length) {
      setHint('No face found — move into the light and face the camera');
      setOval('bad'); setHoldPct(0); st.holdStart = 0;
      return;
    }
    const lm = results.multiFaceLandmarks[0];
    const nose = lm[1], eyeR = lm[33], eyeL = lm[263], cheekR = lm[234], cheekL = lm[454];
    const midEyeX = (eyeR.x + eyeL.x) / 2, midEyeY = (eyeR.y + eyeL.y) / 2;
    const eyeDist = Math.max(0.05, Math.abs(eyeL.x - eyeR.x));
    const offsetNorm = (nose.x - midEyeX) / eyeDist;
    const dR = dist(nose, cheekR), dL = dist(nose, cheekL);
    const cheekScore = (dR - dL) / Math.max(0.001, dR + dL);
    const yawRaw = ((offsetNorm * 90) + (cheekScore * 62)) / 2;
    const faceW = Math.abs(cheekL.x - cheekR.x);
    const pitchRaw = ((nose.y - midEyeY) / Math.max(0.05, faceW)) * 60 - 18;
    st.smoothYaw = st.smoothYaw * 0.65 + yawRaw * 0.35;
    st.smoothPitch = st.smoothPitch * 0.7 + pitchRaw * 0.3;
    const centered = nose.x > 0.38 && nose.x < 0.62 && nose.y > 0.30 && nose.y < 0.68;
    const sizeOk = faceW > 0.18 && faceW < 0.72;
    const m = { yaw: st.smoothYaw, pitch: st.smoothPitch, centered, sizeOk, faceW };
    setYaw(st.smoothYaw);
    const list = st.stepsList || BASE_STEPS;
    if (st.stepIndex < 0 || st.stepIndex >= list.length) return;
    const step = list[st.stepIndex];
    if (!sizeOk) {
      setHint(faceW <= 0.18 ? 'Too far — move a little closer' : 'Too close — move a little further back');
    } else if (!centered && (step.id === 'center' || step.id === 'center2')) {
      // Video is mirrored for the user, so guide in screen directions.
      if (nose.x < 0.38) setHint('Move right, into the oval');
      else if (nose.x > 0.62) setHint('Move left, into the oval');
      else if (nose.y < 0.30) setHint('Move down a little');
      else setHint('Move up a little');
    } else {
      setHint('');
    }
    const ok = step.test(m);
    setOval(ok ? 'good' : 'warn');
    if (ok) {
      if (!st.holdStart) st.holdStart = now;
      const p = Math.min(1, (now - st.holdStart) / step.hold);
      setHoldPct(p * 100);
      if (p >= 1) {
        st.completedTimes[step.id] = true;
        setCompleted({ ...st.completedTimes });
        if (step.id === 'left') capture('left');
        if (step.id === 'right') capture('right');
        st.stepIndex += 1;
        st.holdStart = 0;
        setHoldPct(0);
        if (st.stepIndex >= list.length) { finish(); return; }
        applyStep(st.stepIndex, list);
      }
    } else {
      st.holdStart = 0;
      setHoldPct(0);
    }
  }, [applyStep, capture, finish]);

  const start = useCallback(async () => {
    setError(null); setInfo(''); setResult(null); savedRef.current = false;
    stateRef.current.captures = {}; stateRef.current.completedTimes = {};
    setCompleted({});
    setPhase('starting');
    setBig('Starting camera…');
    setSub('Allow camera access when your browser asks.');
    let stream;
    try {
      await loadFaceMesh();
    } catch {
      setError({ title: 'Face tracking didn’t load.', msg: 'Check your connection and reload this page, then try again. The tracking library loads from a public CDN.' });
      setPhase('error'); onError?.();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError({ title: 'No camera access in this browser.', msg: 'Open this page in Chrome or Safari on your phone and try again.' });
      setPhase('error'); onError?.();
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    } catch (err) {
      if (err && err.name === 'NotAllowedError') setError({ title: 'Camera permission was blocked.', msg: 'Tap the camera / lock icon in your browser bar, allow the camera for this page, then tap Start again.' });
      else if (err && err.name === 'NotFoundError') setError({ title: 'No camera found.', msg: 'This device doesn’t appear to have a front camera available.' });
      else if (err && err.name === 'NotReadableError') setError({ title: 'Camera is busy.', msg: 'Another app is using your camera. Close it and try again.' });
      else setError({ title: 'Camera couldn’t start.', msg: 'Please try again — if it keeps failing, try Chrome or Safari.' });
      setPhase('error'); onError?.();
      return;
    }
    const video = videoRef.current;
    streamRef.current = stream;
    video.srcObject = stream;
    try { await video.play(); } catch { /* autoplay guard */ }
    const st = stateRef.current;
    try {
      if (!faceMeshRef.current) {
        faceMeshRef.current = new window.FaceMesh({ locateFile: (file) => FACE_MESH_BASE + file });
        faceMeshRef.current.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
        faceMeshRef.current.onResults(onResults);
      }
    } catch {
      setError({ title: 'Face tracking couldn’t start.', msg: 'Reload the page and try again.' });
      stopCamera(false);
      setPhase('error'); onError?.();
      return;
    }
    // Randomise the turn order each run, so a recording can't be replayed
    const middle = [BASE_STEPS[1], BASE_STEPS[2]];
    if (Math.random() < 0.5) middle.reverse();
    const list = [BASE_STEPS[0], middle[0], middle[1], BASE_STEPS[3]];
    st.stepsList = list;
    setSteps(list);
    st.running = true; st.startedAt = performance.now(); st.stepIndex = 0; st.holdStart = 0;
    setHint('Looking for your face…');
    setInfo('Loading face tracking… The first check can take a few seconds while the model warms up.');
    setBig('Find the light');
    setSub('Hold still for a moment while tracking starts, then follow the prompts.');
    setPhase('running');
    applyStep(0, list);
    setTimeout(() => {
      if (stateRef.current.running && stateRef.current.stepIndex >= 0) {
        setInfo('Still going? Easy turns are enough. Turn slowly, hold when the oval turns green, and keep your face inside the tall oval.');
      }
    }, 45000);
    (async function loop() {
      while (stateRef.current.running) {
        if (!stateRef.current.sending && video.readyState >= 2) {
          stateRef.current.sending = true;
          try { await faceMeshRef.current.send({ image: video }); } catch { /* next frame */ }
          stateRef.current.sending = false;
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
    })();
  }, [applyStep, onResults, stopCamera]);

  const yawPct = yaw === null ? 50 : 50 - (Math.max(-52, Math.min(52, yaw)) / 52) * 46;
  const yawLabel = yaw === null ? '—' : `${Math.abs(Math.round(yaw))}° — ${Math.abs(yaw) < 10 ? 'centred' : yaw > 0 ? 'turned left' : 'turned right'}`;

  return (
    <div className="live-check">
      <div className="live-check__stage">
        <video ref={videoRef} className="live-check__video" playsInline muted autoPlay hidden={phase !== 'starting' && phase !== 'running'} />
        {(phase === 'idle' || phase === 'error') && (
          <div className="live-check__placeholder">
            <div className="live-check__ring" aria-hidden="true">☺</div>
            <p><strong>Your face goes in the tall oval</strong>Hold your phone at eye level, in good light. Easy left and right turns.</p>
          </div>
        )}
        {phase === 'running' && (
          <>
            <div className={`live-check__oval live-check__oval--${oval}`} aria-hidden="true" />
            {hint && <div className="live-check__hint">{hint}</div>}
          </>
        )}
      </div>

      <div className="live-check__meter" aria-hidden="true">
        <div className="live-check__track"><span className="live-check__dot" style={{ left: `${yawPct}%` }} /></div>
        <div className="live-check__read"><span>Head angle</span><strong>{yawLabel}</strong></div>
      </div>

      <div className="live-check__instruction" role="status">
        <strong>{big}</strong>
        <span>{sub}</span>
        {phase === 'running' && steps[stepIndex] && steps[stepIndex].arrow && (
          <span className="live-check__arrow">{steps[stepIndex].arrow}</span>
        )}
        {phase === 'running' && (
          <span className="live-check__hold"><span style={{ width: `${holdPct}%` }} /></span>
        )}
      </div>

      {info && <p className="note" style={{ margin: 0 }}>{info}</p>}
      {error && (
        <p className="form-error" role="alert">
          <strong>{error.title} </strong>{error.msg}
        </p>
      )}

      <ol className="live-check__steps">
        {steps.map((s, i) => {
          const label = STEP_LABELS[s.id];
          const done = stepIndex === -2 || stepIndex > i || completed[s.id];
          const active = phase === 'running' && stepIndex === i;
          return (
            <li key={s.id} className={done ? 'is-done' : active ? 'is-active' : ''}>
              <span className="live-check__dot-n" aria-hidden="true">{done ? '✓' : i + 1}</span>
              <span><strong>{label.strong}</strong><span>{label.span}</span>{completed[s.id] && <span className="live-check__time">Done in the live take</span>}</span>
            </li>
          );
        })}
      </ol>

      {phase === 'passed' && result && (
        <div className="live-check__result">
          <p style={{ margin: 0 }}><strong>Live check passed</strong> — completed in {result.secs} seconds, {new Date(result.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.</p>
          {result.photo && <img src={result.photo} alt="Your face at the end of the live check" />}
          {result.thumbs.length > 0 && (
            <div className="live-check__thumbs">
              {result.thumbs.map((t) => (
                <figure key={t.label}><img src={t.url} alt={`Captured frame: ${t.label}`} /><figcaption>{t.label}</figcaption></figure>
              ))}
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>These frames stay on this device — they are not uploaded or stored.</p>
        </div>
      )}

      <div className="live-check__actions">
        {phase === 'idle' && <button type="button" className="btn btn--amber" onClick={start}>Start camera check</button>}
        {phase === 'starting' && <button type="button" className="btn btn--amber" disabled>Starting camera…</button>}
        {phase === 'running' && <button type="button" className="btn btn--outline" onClick={() => stopCamera(false)}>Stop</button>}
        {phase === 'error' && <button type="button" className="btn btn--amber" onClick={start}>Try again</button>}
        {phase === 'passed' && <button type="button" className="btn btn--outline" onClick={() => { setResult(null); start(); }}>Do it again</button>}
      </div>

      <p className="small muted" style={{ margin: 0 }}>
        No camera on this computer, or it won’t start? Use “Continue on my phone” below. Still stuck? Email <a href="mailto:muraho@zaniheza.com">muraho@zaniheza.com</a> and the team will help you finish this step another way.
      </p>
    </div>
  );
}
