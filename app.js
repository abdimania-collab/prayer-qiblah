const locMeta = document.getElementById('locMeta');
const dateText = document.getElementById('dateText');
const nextName = document.getElementById('nextName');
const countdown = document.getElementById('countdown');
const timesList = document.getElementById('timesList');
const qiblahAngleEl = document.getElementById('qiblahAngle');
const needle = document.getElementById('needle');
const compassBtn = document.getElementById('compassBtn');
const compassHint = document.getElementById('compassHint');
const themeBtn = document.getElementById('themeBtn');

const api = 'https://' + 'api.aladhan.com' + '/v1';
let qiblahBearing = 118.9;
let timings = null;

if (localStorage.getItem('pqTheme') === 'dark') { document.body.classList.add('dark'); themeBtn.textContent = '☀️ Light'; }
themeBtn.onclick = function() {
  const d = document.body.classList.toggle('dark');
  themeBtn.textContent = d ? '☀️ Light' : '🌙 Dark';
  localStorage.setItem('pqTheme', d ? 'dark' : 'light');
};

function calcQiblah(lat, lon) {
  const kLat = 21.4225 * Math.PI / 180;
  const kLon = 39.8262 * Math.PI / 180;
  const pLat = lat * Math.PI / 180;
  const dLon = kLon - (lon * Math.PI / 180);
  const y = Math.sin(dLon);
  const x = Math.cos(pLat) * Math.tan(kLat) - Math.sin(pLat) * Math.cos(dLon);
  return Math.round(((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360);
}

async function loadTimings(lat, lon, label) {
  locMeta.textContent = label;
  qiblahBearing = calcQiblah(lat, lon);
  qiblahAngleEl.textContent = 'Qiblah Direction: ' + qiblahBearing + '° SE';
  try {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const r = await fetch(api + '/timings/' + dd + '-' + mm + '-' + yyyy + '?latitude=' + lat + '&longitude=' + lon + '&method=3');
    const d = await r.json();
    timings = d.data.timings;
    const h = d.data.date.hijri;
    dateText.textContent = d.data.date.readable + ' • ' + h.day + ' ' + h.month.en + ' ' + h.year;
    updateCountdown();
    setInterval(updateCountdown, 1000);
  } catch (e) {
    locMeta.textContent = 'Error: ' + e.message;
  }
}

function parseTime(str) {
  const clean = str.split(' ')[0];
  const parts = clean.split(':');
  const now = new Date();
  now.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
  return now;
}

function updateCountdown() {
  if (!timings) return;
  const names = new Array('Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha');
  const fard = new Array('Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha');
  const now = new Date();
  let nextP = null;
  let nextT = null;

  for (let i = 0; i < fard.length; i++) {
    const t = parseTime(timings[fard[i]]);
    if (t > now) { nextP = fard[i]; nextT = t; break; }
  }
  if (!nextP) {
    nextP = 'Fajr';
    nextT = parseTime(timings.Fajr);
    nextT.setDate(nextT.getDate() + 1);
  }

  const diff = Math.max(0, Math.floor((nextT - now) / 1000));
  const hrs = String(Math.floor(diff / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const secs = String(diff % 60).padStart(2, '0');

  nextName.textContent = 'Next: ' + nextP + ' (' + timings[nextP].split(' ')[0] + ')';
  countdown.textContent = hrs + ':' + mins + ':' + secs;

  timesList.innerHTML = '';
  names.forEach(function(n) {
    const row = document.createElement('div');
    row.className = 'row' + (n === nextP ? ' active' : '');
    const s1 = document.createElement('span'); s1.textContent = n;
    const s2 = document.createElement('span'); s2.textContent = timings[n].split(' ')[0];
    row.appendChild(s1); row.appendChild(s2);
    timesList.appendChild(row);
  });
}

function handleOrientation(e) {
  let heading = e.webkitCompassHeading || (e.alpha !== null ? 360 - e.alpha : null);
  if (heading !== null) {
    const rot = (qiblahBearing - heading + 360) % 360;
    needle.style.transform = 'rotate(' + rot + 'deg)';
    compassHint.textContent = 'Compass active • Rotate until 🕋 points straight up.';
  }
}

compassBtn.onclick = function() {
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission().then(function(res) {
      if (res === 'granted') window.addEventListener('deviceorientation', handleOrientation, true);
    });
  } else {
    window.addEventListener('deviceorientationabsolute', handleOrientation, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
  }
  compassBtn.textContent = '🧭 Compass Enabled';
};

if (navigator.geolocation) {
  navigator.geolocation.getCurrentPosition(
    function(pos) { loadTimings(pos.coords.latitude, pos.coords.longitude, '📍 Using your live GPS location'); },
    function() { loadTimings(51.4613, -0.1383, '📍 London, UK (Default location)'); }
  );
} else {
  loadTimings(51.4613, -0.1383, '📍 London, UK (Default location)');
}
