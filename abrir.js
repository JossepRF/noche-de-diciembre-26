"use strict";
(() => {
  const form = document.querySelector("#unlock");
  const field = document.querySelector("#key");
  const hint = document.querySelector("#response");
  const toggle = document.querySelector("#reveal");
  toggle.onclick = () => {
    const shown = field.type === "password";
    field.type = shown ? "text" : "password";
    toggle.setAttribute("aria-pressed",String(shown));
    toggle.setAttribute("aria-label", shown ? "Ocultar clave" : "Mostrar clave");
  };
  const button = form.querySelector("[type=submit]");
  const control = document.getElementById("intro-control");
  const normalize = () => field.value.replace(/[-\s]/g,"").toUpperCase();
  let download, attempt, audio;
  function bytes(encoded) {
    const raw = atob(encoded), result = new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++) result[i]=raw.charCodeAt(i);
    return result;
  }
  async function loadArchive() {
    const sealed = document.getElementById("sealed");
    if (sealed) return bytes(sealed.textContent);
    const res = await fetch("romance.bin",{cache:"no-store",credentials:"omit"});
    if (!res.ok) throw new Error("download");
    return new Uint8Array(await res.arrayBuffer());
  }
  // La descarga se adelanta, pero el sonido solo se abre con una clave válida.
  function preload() {
    if(!download) download = loadArchive().catch(()=>{download=null;return null;});
    return download;
  }
  preload();
  async function decrypt(value) {
    const archive = await preload();
    if(!archive) throw new Error("download");
    const source = await crypto.subtle.importKey("raw",new TextEncoder().encode(value),"PBKDF2",false,["deriveKey"]);
    const key = await crypto.subtle.deriveKey({name:"PBKDF2",salt:archive.slice(0,16),iterations:600000,hash:"SHA-256"},source,{name:"AES-GCM",length:256},false,["decrypt"]);
    const clear = await crypto.subtle.decrypt({name:"AES-GCM",iv:archive.slice(16,28)},key,archive.subarray(28));
    return JSON.parse(new TextDecoder().decode(clear));
  }
  function discard() {
    attempt = null;
    if(audio) {
      audio.pause();
      URL.revokeObjectURL(audio.src);
      audio = null;
    }
    control.hidden = true;
    button.disabled = false;
  }
  function playIntro() {
    const track = audio;
    track.userPaused = false;
    track.play().then(()=>{
      if(track!==audio) return;
      hint.textContent = "Ya suena tu canción ♡";
      control.textContent = "Pausar música";
    }).catch(()=>{
      if(track!==audio || track.userPaused) return;
      hint.textContent = "Tu sorpresa está lista.";
      control.textContent = "Reproducir música";
    });
  }
  control.onclick = () => {
    if(!audio) return;
    if(audio.paused || audio.error) playIntro();
    else {
      audio.userPaused = true;
      audio.pause();
      control.textContent = "Reanudar música";
      hint.textContent = "Tu sorpresa está lista.";
    }
  };
  function prepare(value) {
    if(attempt?.value===value) return attempt.ready;
    discard();
    const active = attempt = {value};
    hint.textContent = "Preparando tu sorpresa…";
    active.ready = decrypt(value).then(payload=>{
      if(attempt!==active || normalize()!==value) return null;
      if(payload.escenas.song) {
        audio = new Audio();
        audio.loop = true;
        audio.src = URL.createObjectURL(new Blob([bytes(payload.escenas.song)],{type:"audio/mpeg"}));
        delete payload.escenas.song;
        control.hidden = false;
        playIntro();
      }
      return payload;
    }).catch(e=>{
      if(attempt===active) {
        discard();
        hint.textContent = e.name==="OperationError" ? "Esa clave no coincide. Inténtalo de nuevo." : "No se pudo abrir. Revisa la conexión y vuelve a intentarlo.";
      }
      return null;
    });
    return active.ready;
  }
  field.addEventListener("input",()=>{
    const value=normalize();
    if(attempt?.value===value) return;
    discard();
    hint.textContent = "Al completar la clave empezará la música.";
    if(value.length===20 && window.crypto?.subtle) prepare(value);
  });
  window.addEventListener("pagehide",discard,{once:true});
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    if (!window.crypto?.subtle) {
      hint.textContent = "Abre el enlace seguro en Safari o Chrome.";
      return;
    }
    const value=normalize();
    if(value.length!==20) {
      hint.textContent = "La clave tiene 20 caracteres. Puedes pegarla con guiones.";
      return;
    }
    if(attempt?.value===value && audio?.paused && !audio.userPaused) playIntro();
    const ready = prepare(value);
    button.disabled = true;
    hint.textContent = "Abriendo tu sorpresa…";
    try {
      const payload = await ready;
      if(!payload || attempt?.ready!==ready) return;
      field.value = "";
      const doc = new DOMParser().parseFromString(payload.html,"text/html");
      document.title = doc.title;
      window.recuerdos = payload.memories;
      window.album = payload.album;
      window.escenas = payload.escenas;
      window.protectedAlbum = true;
      window.introTrack = audio;
      audio = null;
      attempt = null;
      download = null;
      document.body.replaceWith(doc.body);
      const app = document.createElement("script");
      app.src = "app.js?v=26p";
      app.onerror = () => {location.reload()};
      document.head.append(app);
      window.scrollTo(0,0);
      window.addEventListener("pagehide",()=>{document.body.replaceChildren();window.album=null;window.recuerdos=null});
      window.addEventListener("pageshow",e=>{if(e.persisted) location.reload()});
    } catch(e) {
      hint.textContent = e.name === "OperationError" ? "Esa clave no coincide. Inténtalo de nuevo." : "No se pudo abrir. Revisa la conexión y vuelve a intentarlo.";
      button.disabled = false;
    }
  };
})();
