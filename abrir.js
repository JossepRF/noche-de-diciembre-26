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
  let archive;
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector("[type=submit]");
    if (button.disabled) return;
    if (!window.crypto?.subtle) {
      hint.textContent = "Abre el enlace seguro en Safari o Chrome.";
      return;
    }
    const value = field.value.replace(/[-\s]/g,"").toUpperCase();
    if (value.length !== 20) {
      hint.textContent = "La clave tiene 20 caracteres. Puedes pegarla con guiones.";
      return;
    }
    button.disabled = true;
    hint.textContent = "Abriendo tu sorpresa…";
    try {
      if (!archive) {
        const res = await fetch("romance.bin",{cache:"no-store",credentials:"omit"});
        if (!res.ok) throw new Error("download");
        archive = new Uint8Array(await res.arrayBuffer());
      }
      const source = await crypto.subtle.importKey("raw",new TextEncoder().encode(value),"PBKDF2",false,["deriveKey"]);
      const key = await crypto.subtle.deriveKey({name:"PBKDF2",salt:archive.slice(0,16),iterations:600000,hash:"SHA-256"},source,{name:"AES-GCM",length:256},false,["decrypt"]);
      const clear = await crypto.subtle.decrypt({name:"AES-GCM",iv:archive.slice(16,28)},key,archive.subarray(28));
      const payload = JSON.parse(new TextDecoder().decode(clear));
      field.value = "";
      const doc = new DOMParser().parseFromString(payload.html,"text/html");
      document.title = doc.title;
      window.recuerdos = payload.memories;
      window.album = payload.album;
      window.escenas = payload.escenas;
      window.protectedAlbum = true;
      document.body.replaceWith(doc.body);
      archive = null;
      const app = document.createElement("script");
      app.src = "app.js";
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
