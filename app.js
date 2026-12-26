"use strict";

const get = id => document.getElementById(id);
const birthday = Date.parse("2026-12-26T00:00:00-05:00");
const digits = document.querySelectorAll(".clock b");
const scenes = ["home","gift","stars","letter","pairs","wall","cinema","cake","dates","final"];
const memories = window.recuerdos || {photos:{}};
const {clips,thumbs,tracks,sourcePlaylist,extras} = window.escenas;
const playlist = /^[a-zA-Z0-9]{22}$/.test(memories.playlist) ? memories.playlist : "";
const radio = get("radio");
// El mismo elemento conserva la posición durante toda la visita.
const song = window.introTrack || new Audio();
delete window.introTrack;
song.loop = true;
song.preload = "auto";
let songURL;
let retryOnStart = false;
let streaming = false;
const seek = get("seek-song");
const playSong = get("play-song");
const muteSong = get("mute-song");
const timeLabel = s => Math.floor(s/60) + ":" + String(Math.floor(s%60)).padStart(2,"0");
function songProgress() {
  if(!Number.isFinite(song.duration)) return;
  seek.max = song.duration;
  seek.value = song.currentTime;
  get("duration").textContent = timeLabel(song.duration);
  get("elapsed").textContent = timeLabel(song.currentTime);
  seek.setAttribute("aria-valuetext",timeLabel(song.currentTime)+" de "+timeLabel(song.duration));
}
function updateSong() {
  const playing = !streaming && !song.paused && !song.error;
  get("music").classList.toggle("playing",playing);
  playSong.setAttribute("aria-label",playing ? "Pausar canción" : "Reproducir canción");
  muteSong.setAttribute("aria-pressed",String(song.muted));
  muteSong.setAttribute("aria-label",song.muted ? "Activar sonido" : "Silenciar canción");
}
function songNotice(text) {
  get("song-hint").textContent = text;
  get("song-hint").hidden = !text;
}
async function startSong() {
  retryOnStart = false;
  if(streaming) return;
  try {
    if(song.error) song.load();
    await song.play();
    songNotice("");
  } catch(error) {
    if(streaming || error.name === "AbortError") return;
    retryOnStart = error.name === "NotAllowedError";
    songNotice(retryOnStart ? "Toca ▶ para que empiece a sonar." : "No se pudo reproducir la canción. Prueba con Spotify.");
  }
  updateSong();
}
song.onplay = song.onpause = song.onvolumechange = updateSong;
song.onloadedmetadata = song.ontimeupdate = songProgress;
seek.oninput = () => { if(Number.isFinite(song.duration)) song.currentTime = Number(seek.value); };
muteSong.onclick = () => { song.muted = !song.muted; updateSong(); };
playSong.onclick = () => {
  if(song.paused || song.error) startSong();
  else { retryOnStart = false; song.pause(); }
};
get("music").querySelector(".primary").addEventListener("click",()=>{
  if(retryOnStart && !streaming) startSong();
});
function loadSong() {
  if (song.src) {
    songURL = song.src;
    songProgress();
    updateSong();
    if (song.paused && !song.userPaused) startSong();
    if (song.error) songNotice("No se pudo reproducir la canción. Prueba con Spotify.");
    return;
  }
  if (window.escenas.song) {
    const raw = atob(window.escenas.song);
    delete window.escenas.song;
    const bytes = new Uint8Array(raw.length);
    for(let i=0;i<bytes.length;i++) bytes[i]=raw.charCodeAt(i);
    songURL = URL.createObjectURL(new Blob([bytes],{type:"audio/mpeg"}));
    song.src = songURL;
  } else if(!window.protectedAlbum) {
    song.src = get("our-track").dataset.localSrc;
  } else {
    songNotice("Elige nuestra playlist para escuchar música.");
    return;
  }
  startSong();
}
window.addEventListener("pagehide",()=>{
  song.pause();
  if(songURL) URL.revokeObjectURL(songURL);
},{once:true});
let lastTrack = "";
function chooseTrack() {
  const options = tracks.filter(id => id !== lastTrack);
  lastTrack = options[Math.floor(Math.random()*options.length)];
  get("spotify").src = "https://open.spotify.com/embed/track/" + lastTrack + "?theme=0";
  get("whole").hidden = false;
}
function fullList() {
  get("spotify").src = "https://open.spotify.com/embed/playlist/" + playlist + "?theme=0";
  get("whole").hidden = true;
}
function expandRadio(expanded) {
  get("music").classList.toggle("expanded",expanded);
  get("jukebox").setAttribute("aria-expanded",String(expanded));
  get("jukebox").setAttribute("aria-label",expanded ? "Minimizar reproductor" : "Mostrar reproductor");
  radio.inert = !expanded && current !== "music";
}
get("jukebox").onclick = () => expandRadio(!get("music").classList.contains("expanded"));
document.addEventListener("keydown",event=>{
  if(event.key==="Escape" && current!=="music") expandRadio(false);
});
document.addEventListener("pointerdown",event=>{
  if(current!=="music" && !radio.contains(event.target) && !get("jukebox").contains(event.target)) expandRadio(false);
});
scenes.unshift("music");
get("source-toggle").hidden = !playlist;
get("playlist-link").hidden = !playlist;
if (playlist) {
  get("listen").href = "https://open.spotify.com/playlist/" + playlist;
  get("playlist-link").href = get("listen").href;
  get("shuffle").hidden = playlist !== sourcePlaylist || tracks.length < 2;
  get("shuffle").onclick = chooseTrack;
  get("whole").onclick = fullList;
  get("source-toggle").onclick = () => {
    streaming = !streaming;
    get("streaming").hidden = !streaming;
    get("our-track").hidden = streaming;
    get("source-toggle").textContent = streaming ? "Volver a nuestra canción" : "Escuchar la playlist aquí";
    if(streaming) {
      song.pause();
      fullList();
    } else {
      get("spotify").removeAttribute("src");
      startSong();
    }
    updateSong();
  };
}

const viewer = get("viewer");
const album = window.album || [];
const sequence = ["home","gift","cake","music","final"];
let selected = 0;
function displayPhoto(index) {
  if (!album.length) return;
  selected = (index + album.length) % album.length;
  const entry = album[selected];
  const image = viewer.querySelector("img");
  image.src = entry.src;
  image.alt = "Nuestro álbum, foto " + (selected + 1);
  viewer.querySelector("p").textContent = entry.caption;
  get("credit").textContent = entry.credit;
  get("count").textContent = (selected + 1) + " / " + album.length;
  if (!viewer.open) viewer.showModal();
}
get("album-open").hidden = !album.length;
get("album-open").onclick = () => displayPhoto(0);
get("prev").onclick = () => displayPhoto(selected - 1);
get("next").onclick = () => displayPhoto(selected + 1);
viewer.onkeydown = e => {
  if (e.key === "ArrowLeft") displayPhoto(selected - 1);
  if (e.key === "ArrowRight") displayPhoto(selected + 1);
};
let finger;
viewer.addEventListener("touchstart",e => {
  finger = e.touches.length === 1 ? e.touches[0] : null;
},{passive:true});
viewer.addEventListener("touchend",e => {
  if (!finger) return;
  const dx = e.changedTouches[0].clientX - finger.clientX;
  const dy = e.changedTouches[0].clientY - finger.clientY;
  if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) displayPhoto(selected + Math.sign(-dx));
  finger = null;
},{passive:true});
sequence.forEach((id,index) => {
  if (!album.length) return;
  const first = index * 2;
  if (memories.photos[id]) thumbs[first] = album[first].src = memories.photos[id];
  const strip = document.createElement("div");
  strip.className = "prints";
  for (const key of [first,first+1]) {
    const print = document.createElement("button");
    print.className = "print";
    const photo = new Image();
    photo.src = album[key].src;
    photo.style.objectPosition = "50% " + album[key].focus + "%";
    photo.alt = "Un recuerdo nuestro";
    const label = document.createElement("span");
    label.textContent = album[key].short;
    print.setAttribute("aria-label", "Ampliar foto · " + label.textContent);
    print.append(photo, label);
    print.onclick = () => displayPhoto(key);
    strip.append(print);
  }
  (id === "music" ? get(id).querySelector(".turntable") : get(id)).prepend(strip);
  get(id).classList.add("album");
});
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};
let current = "home";
let opening;
let tick;

function updateTime() {
  clearTimeout(tick);
  const remaining = birthday - Date.now();
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  digits.forEach((el, i) => {
    const value = String(values[i]).padStart(2, "0");
    if (el.textContent !== value) el.textContent = value;
  });
  const arrived = remaining <= 0;
  if (arrived && !get("countdown").hidden && current === "home") celebrate();
  get("countdown").hidden = arrived;
  get("wish").hidden = !arrived;
  if (!arrived) tick = setTimeout(updateTime, remaining % 1000 + 20);
}

function show(id) {
  clearTimeout(opening);
  if (current === "cinema") setLoop(false);
  if (current !== "music") get(current).hidden = true;
  get("unwrap").classList.remove("open");
  get("back").hidden = id === scenes[0];
  if (id === "cake") {
    candles.forEach(c => c.disabled = false);
    get("tip").textContent = "Cierra los ojos y piensa en algo bonito.";
    get("blow").hidden = false;
    get("blow").textContent = "Apagar las velas";
    get("last").hidden = true;
  }
  current = id;
  document.body.dataset.scene = id;
  get(id).hidden = false;
  get("music").classList.toggle("docked",id !== "music");
  get("jukebox").hidden = id === "music";
  expandRadio(false);
  if (id === "cinema") project(film);
  window.scrollTo(0, 0);
  get(id).querySelector("h1,h2").focus({preventScroll:true});
  if (id === "final") celebrate();
}
document.querySelectorAll("[data-next]").forEach(button => {
  button.addEventListener("click", () => show(button.dataset.next));
});
get("back").onclick = () => show(scenes[Math.max(0, scenes.indexOf(current) - 1)]);
get("unwrap").onclick = () => {
  if (get("unwrap").classList.contains("open")) return;
  get("unwrap").classList.add("open");
  celebrate();
  opening = setTimeout(() => show("stars"), still ? 0 : 1350);
};
const candles = [...document.querySelectorAll(".candle")];
function extinguish(list) {
  list.forEach(c => c.disabled = true);
  const count = candles.filter(c => !c.disabled).length;
  if (!count) {
    get("tip").textContent = "Que se cumpla, mi amor.";
    get("blow").hidden = true;
    get("last").hidden = false;
    get("last").focus({preventScroll:true});
    celebrate();
  } else {
    get("blow").textContent = count === 1 ? "Apagar la última vela" : "Apagar las velas";
  }
}
candles.forEach(c => c.onclick = () => extinguish([c]));
get("blow").onclick = () => extinguish(candles);

// Las estrellas, los pétalos y las celebraciones se dibujan en una sola capa.
const sky = get("sky");
const ctx = sky.getContext("2d");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let still = preference.matches;
let width, height, stars, petals, sparks = [];
let frame, lastFrame = 0, time = 0;
const random = Math.random;
function resize() {
  const scale = Math.min(devicePixelRatio || 1, 2);
  width = innerWidth;
  height = innerHeight;
  sky.width = Math.round(width * scale);
  sky.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  stars = Array.from({length:Math.min(215, 65 + width / 9)}, (_, i) => ({
    x:random() * width, y:random() * height * .88, a:random() * 6.28,
    size:i % 12 ? random() * 1.2 + .3 : 3 + random() * 4, speed:.7 + random() * 1.8
  }));
  petals = Array.from({length:width < 680 ? 10 : 19}, (_, i) => ({
    x: (i % 2 ? 1 : -1) * (.18 + random() * .33),
    y:random(), size:5 + random() * 10, speed:.028 + random() * .032, phase:random() * 15
  }));
  draw();
}
function star(x, y, size) {
  ctx.beginPath();
  if (size < 2) ctx.arc(x,y,size,0,Math.PI * 2);
  else {
    ctx.moveTo(x,y-size);
    ctx.quadraticCurveTo(x+.35,y-.3,x+size*.7,y);
    ctx.quadraticCurveTo(x+.4,y+.4,x,y+size);
    ctx.quadraticCurveTo(x-.4,y+.4,x-size*.7,y);
    ctx.quadraticCurveTo(x-.35,y-.3,x,y-size);
  }
  ctx.fill();
}
function draw() {
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle = "#fff1ce";
  for (const s of stars) {
    ctx.globalAlpha = (.56 + .41 * Math.sin(s.a + time * s.speed)) * (Math.abs(s.x / width - .5) < .22 && s.y > height * .18 ? .45 : 1);
    star(s.x,s.y,s.size);
  }
  for (const p of petals) {
    const y = ((time * p.speed + p.y) % 1) * (height + 50) - 25;
    const phase = p.phase + time * .74;
    const x = (.5 + p.x) * width + Math.sin(phase) * 34;
    ctx.save();
    ctx.globalAlpha = Math.abs(x / width - .5) < .3 ? .3 : .72;
    ctx.translate(x,y);
    ctx.rotate(phase * 1.3);
    ctx.scale(p.size, p.size * (.25 + .75 * Math.abs(Math.sin(phase))));
    const gradient = ctx.createLinearGradient(-1,0,1,0);
    gradient.addColorStop(0,"#ffdae4");
    gradient.addColorStop(.65,"#f58cba");
    gradient.addColorStop(1,"#bb386e");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-.9,.35);
    ctx.bezierCurveTo(-.55,-.65,.62,-.56,.8,-.35);
    ctx.bezierCurveTo(.56,.37,-.34,.53,-.9,.35);
    ctx.fill();
    ctx.restore();
  }
  sparks = sparks.filter(s => time - s.start < 2.1);
  for (const s of sparks) {
    const age = time - s.start;
    ctx.globalAlpha = 1 - age / 2.1;
    ctx.fillStyle = s.color;
    star(width / 2 + s.dx * age,height * .52 + s.dy * age + age * age * 110,s.size);
  }
  ctx.globalAlpha = 1;
}
function animate(now) {
  if (now - lastFrame > 31) {
    time += Math.min(60, now - lastFrame) / 1000;
    lastFrame = now;
    draw();
  }
  frame = requestAnimationFrame(animate);
}
function celebrate() {
  if (still) return;
  for (let i=0;i<95;i++) {
    const angle = random() * Math.PI * 2;
    const speed = 80 + random() * Math.min(width * .6,450);
    sparks.push({start:time,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed-145,size:random()*6+2,color:["#ffb9d3","#fff2b8","#fff"][i%3]});
  }
}
function setMotion(paused) {
  still = paused;
  document.body.classList.toggle("still", still);
  if (current === "cinema") {
    setLoop(!still && !document.hidden);
  }
  const label = still ? "Activar animaciones" : "Pausar animaciones";
  get("motion").setAttribute("aria-label", label);
  get("motion").title = label;
  cancelAnimationFrame(frame);
  if (still) {
    sparks = [];
    draw();
  } else if (!document.hidden) frame = requestAnimationFrame(animate);
}
get("motion").onclick = () => setMotion(!still);
preference.addEventListener?.("change", e => setMotion(e.matches));
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  if (!get("motion")) return;
  setMotion(still);
  if (!document.hidden) updateTime();
});
// Las actividades conservan su estado al avanzar y al volver.
let film = 0;
function mix(list) {
  const a = list.slice();
  for (let i=a.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
function makeButton(parent,label,action) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label",label);
  el.onclick = action;
  get(parent).append(el);
  return el;
}
function miniature(parent,src) {
  const image = new Image();
  image.alt = "";
  image.decoding = "async";
  image.src = src;
  parent.append(image);
}
function finishGame(section) {
  get(section).querySelector(".skip").hidden = true;
  get(section).querySelector(".primary").hidden = false;
  celebrate();
}
function buildSky() {
  const words = window.escenas.notes.words;
  let glowing = 0;
  const points = [[170,60],[91,26],[32,92],[89,164],[170,209],[251,164],[308,92],[249,26]];
  const box=get("constellation");
  points.forEach(([x,y],index)=>{
    const star = makeButton("constellation","Encender estrella "+(index+1),()=>{
      if(!star.classList.contains("lit")) {
        star.classList.add("lit");
        star.setAttribute("aria-pressed","true");
        glowing++;
        if(glowing===points.length){
          box.classList.add("complete");
          finishGame("stars");
        }
      }
      get("star-word").textContent = words[index];
      box.dataset.progress = glowing + " / " + points.length;
    });
    star.textContent = "✦";
    star.setAttribute("aria-pressed","false");
    star.style.left = x/3.4+"%";
    star.style.top = y/2.3+"%";
    star.style.animationDelay = (-index*.55)+"s";
  });
  box.dataset.progress = "0 / 8";
}
function deal() {
  const grid=get("cards");
  grid.replaceChildren();
  get("replay").hidden=true;
  get("pairs").querySelector(".primary").hidden=true;
  get("pairs").querySelector(".skip").hidden=false;
  const messages=window.escenas.notes.messages;
  let first=null,locked=false,hits=0,attempts=0;
  const score=()=>{get("score").textContent=hits+" de 6 parejas · "+attempts+" intentos"};
  score();
  get("pair-word").textContent="Si me das a elegir, siempre te elijo a ti.";
  const pool=mix([0,1,2,3,4,8,9,10,11,12,17,19,24,28,31,33,35,37,40,42]).slice(0,6);
  mix([...pool,...pool]).forEach((photo,i)=>{
    const card=makeButton("cards","Carta "+(i+1),()=>{
      if(locked||card.classList.contains("up")) return;
      card.classList.add("up");
      card.setAttribute("aria-label","Foto "+(pool.indexOf(photo)+1));
      if(!first){first=card;return}
      const other=first;
      first=null;
      attempts++;
      if(other.dataset.id===card.dataset.id){
        [other,card].forEach(c=>{
          c.disabled=true;
          c.classList.add("match");
        });
        get("pair-word").textContent=messages[hits++];
        if(hits===6){
          get("replay").hidden=false;
          finishGame("pairs");
        }
      } else {
        locked=true;
        setTimeout(()=>{
          [card,other].forEach(c=>{
            c.classList.remove("up");
            c.setAttribute("aria-label","Carta "+(Number(c.dataset.position)+1));
          });
          locked=false;
        },850);
      }
      score();
    });
    card.dataset.id=photo;
    card.dataset.position=i;
    miniature(card,thumbs[photo]);
  });
}
function buildHeart() {
  const rows=[".##...##.","####.####","#########","####♥####",".#######.","..#####..","...###...","....#...."];
  const ids=mix([...thumbs.keys(),...extras]);
  const cats=new Set([10,31,33]),found=new Set();
  rows.forEach((row,r)=>Array.from(row).forEach((mark,c)=>{
    if(mark===".") return;
    const idx=mark==="♥"?null:ids.pop();
    const btn=makeButton("mosaic",idx===null?"Leer nota secreta":"Ver foto "+(idx+1),()=>{
      if(idx===null){
        get("found").textContent="En todas estas fotos hay algo que no sale. Mi sonrisa detrás de la cámara.";
        celebrate();
        return;
      }
      if(cats.has(idx)){
        const before=found.size;
        found.add(idx);
        btn.classList.add("caught");
        get("found").textContent=found.size===3?"¡Los tres! Has ganado una tarde de mimos y siesta juntos.":found.size+" de 3 · Queda algún bigotito por descubrir.";
        if(found.size===3 && before<3) celebrate();
      }
      displayPhoto(idx);
    });
    btn.style.gridArea=(r+1)+" / "+(c+1);
    if(idx===null)btn.textContent="♥";
    else {
      btn.dataset.photo=idx;
      miniature(btn,thumbs[idx]);
    }
  }));
}
const filmLines=window.escenas.notes.filmLines;
function setLoop(playing){
  const frame=get("loop");
  frame.src=playing?clips[film].src:clips[film].poster;
  frame.style.animationPlayState=playing?"running":"paused";
  get("playmark").hidden=playing;
  get("loop-toggle").setAttribute("aria-label",playing?"Pausar recuerdo":"Ver recuerdo en movimiento");
}
function project(index) {
  film=(index+clips.length)%clips.length;
  const video=get("loop");
  video.classList.toggle("portrait",film!==0);
  video.classList.toggle("drift",film>=2);
  get("film-line").textContent=filmLines[film];
  Array.from(get("reels").children).forEach((b,i)=>b.setAttribute("aria-pressed",String(i===film)));
  setLoop(!still);
}
function buildCinema(){
  get("loop-toggle").onclick=()=>setLoop(!get("playmark").hidden);
  clips.forEach((clip,i)=>{
    const b=makeButton("reels","Recuerdo en movimiento "+(i+1),()=>project(i));
    miniature(b,clip.poster);
  });
}
function buildDates(){
  const plans=mix(window.escenas.notes.plans);
  plans.forEach(([title,text],i)=>{
    const b=makeButton("tickets","Abrir sobre "+(i+1),()=>{
      for(const other of get("tickets").children)other.setAttribute("aria-pressed",String(other===b));
      const voucher=get("voucher");
      voucher.querySelector("h3").textContent=title;
      voucher.querySelector("p").textContent=text;
      voucher.hidden=false;
      celebrate();
    });
    b.innerHTML='<span aria-hidden="true">♥</span>';
    b.setAttribute("aria-pressed","false");
  });
}
function startChapters(){
  buildSky();
  deal();
  get("replay").onclick=deal;
  buildHeart();
  buildCinema();
  buildDates();
}

startChapters();
resize();
setMotion(still);
updateTime();
show(scenes[0]);
get("relock").hidden = !window.protectedAlbum;
get("relock").onclick = () => { song.pause(); location.reload(); };
loadSong();
