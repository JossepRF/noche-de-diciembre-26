"use strict";

const get = id => document.getElementById(id);
const birthday = Date.parse("2026-12-26T00:00:00-05:00");
const digits = document.querySelectorAll(".clock b");
const scenes = ["home", "gift", "letter", "cake", "final"];
const memories = window.recuerdos || {photos:{}};
const playlist = /^[a-zA-Z0-9]{22}$/.test(memories.playlist) ? memories.playlist : "";
if (playlist) {
  scenes.splice(scenes.indexOf("final"), 0, "music");
  get("last").dataset.next = "music";
  get("last").textContent = "Nuestras canciones";
  get("listen").href = "https://open.spotify.com/playlist/" + playlist;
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
  if (memories.photos[id]) album[first].src = memories.photos[id];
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
  const anchor = {home:".ornament",gift:"#unwrap",cake:".dessert",music:".player",final:".lead"}[id];
  get(id).querySelector(anchor).before(strip);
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
  if (id === "music" && playlist && !get("spotify").hasAttribute("src")) {
    get("spotify").src = "https://open.spotify.com/embed/playlist/" + playlist + "?theme=0";
  }
  if (current === "music") get("spotify").removeAttribute("src");
  get(current).hidden = true;
  get("unwrap").classList.remove("open");
  get("back").hidden = id === "home";
  if (id === "cake") {
    candles.forEach(c => c.disabled = false);
    get("tip").textContent = "Cierra los ojos y piensa en algo bonito.";
    get("blow").hidden = false;
    get("blow").textContent = "Apagar las velas";
    get("last").hidden = true;
  }
  current = id;
  get(id).hidden = false;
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
  opening = setTimeout(() => show("letter"), still ? 0 : 1350);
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
resize();
setMotion(still);
updateTime();
get("relock").hidden = !window.protectedAlbum;
get("relock").onclick = () => location.reload();
