/* Nuvra: Android app shims. Only active inside the Android app (window.NuvraAndroid).
   The Android WebView has no speech recognition or speech synthesis, so the app
   provides them natively and this file wraps them in the standard web APIs. */
(function () {
  const A = window.NuvraAndroid;
  if (!A) return;
  document.documentElement.classList.add('in-android');
  window.addEventListener('load', () => setTimeout(() => { try { A.ready && A.ready(); } catch (e) { /* ignore */ } }, 800));

  /* ---- speech recognition ---- */
  if (A.listenStart) {
    let active = null;
    window.__nuvraSR = {
      result(text, fin) { if (!active) return; const r = [{ 0: { transcript: text }, isFinal: !!fin, length: 1 }]; active.onresult && active.onresult({ resultIndex: 0, results: r }); },
      error(code) { if (!active) return; active.onerror && active.onerror({ error: code }); },
      end() { const a = active; active = null; if (a && a.onend) a.onend(); },
    };
    class NativeSR {
      constructor() { this.lang = 'en-US'; this.interimResults = true; this.continuous = false; this.onresult = null; this.onerror = null; this.onend = null; }
      start() { if (active) { try { A.listenStop(); } catch (e) { /* ignore */ } } active = this; A.listenStart(this.lang || 'en-US'); }
      stop() { try { A.listenStop(); } catch (e) { /* ignore */ } }
      abort() { const a = active; active = null; try { A.listenStop(); } catch (e) { /* ignore */ } if (a && a.onend) a.onend(); }
    }
    window.SpeechRecognition = NativeSR; try { window.webkitSpeechRecognition = NativeSR; } catch (e) { /* ignore */ }
  }

  /* ---- speech synthesis ---- */
  if (A.speak) {
    const pending = {}; let seq = 0; let speaking = 0;
    window.__nuvraTTS = {
      done(id) { const u = pending[id]; delete pending[id]; speaking = Math.max(0, speaking - 1); if (u && u.onend) u.onend({}); },
      error(id) { const u = pending[id]; delete pending[id]; speaking = Math.max(0, speaking - 1); if (u && u.onerror) u.onerror({}); },
    };
    window.SpeechSynthesisUtterance = function (text) { this.text = text || ''; this.rate = 1; this.lang = ''; this.onend = null; this.onerror = null; };
    const synth = {
      get speaking() { return speaking > 0; },
      speak(u) { const id = 'u' + (++seq); pending[id] = u; speaking++; A.speak(id, String(u.text || ''), Number(u.rate) || 1, u.lang || ''); },
      cancel() { try { A.stopSpeak(); } catch (e) { /* ignore */ } Object.keys(pending).forEach((id) => window.__nuvraTTS.done(id)); speaking = 0; },
      getVoices() { return []; },
      pause() { /* not supported */ }, resume() { /* not supported */ },
    };
    try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true }); } catch (e) { try { window.speechSynthesis = synth; } catch (e2) { /* ignore */ } }
  }
})();
