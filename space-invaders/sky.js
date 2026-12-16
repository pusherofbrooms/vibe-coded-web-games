// Paint the distant landscape once per sector, leaving only the stars in motion.
const sky = document.createElement('canvas');
sky.width = 640;
sky.height = 480;
let sector = 0;
function paintSky(wave) {
  sector = wave;
  const c = sky.getContext('2d');
  const tint = ['#38d4cf','#9077ff','#ff648d'][(wave-1)%3];
  const gradient = c.createLinearGradient(0,0,0,480);
  gradient.addColorStop(0,'#04091c');
  gradient.addColorStop(.55,'#131e40');
  gradient.addColorStop(.9,tint);
  gradient.addColorStop(1,'#121735');
  c.fillStyle = gradient;
  c.fillRect(0,0,640,480);
  c.save();
  c.translate(495,122);
  c.rotate(-.33);
  c.globalAlpha = .32;
  c.strokeStyle = tint;
  c.lineWidth = 7;
  c.beginPath(); c.ellipse(0,0,139,23,0,0,Math.PI*2); c.stroke();
  const planet = c.createLinearGradient(0,-74,0,70);
  planet.addColorStop(0,tint);
  planet.addColorStop(.33,'#384471');
  planet.addColorStop(1,'#0c1230');
  c.fillStyle = planet;
  c.beginPath(); c.arc(0,0,74,0,Math.PI*2); c.fill();
  c.lineWidth = 2;
  c.beginPath(); c.ellipse(0,0,152,29,0,0,Math.PI); c.stroke();
  c.restore();
  for (let x=0;x<640;x+=4) {
    const y = 264 + 34*Math.sin(x/85) + 16*Math.cos(x/42);
    const light = c.createLinearGradient(0,y-75,0,y+55);
    light.addColorStop(0,tint+'00');
    light.addColorStop(.6,tint+'44');
    light.addColorStop(1,tint+'00');
    c.fillStyle = light;
    c.globalAlpha = .7 + .3*Math.sin(x*3);
    c.fillRect(x,y-75,4,130);
  }
  c.globalAlpha = 1;
  for (let layer=0;layer<3;layer++) {
    for (let x=0;x<640;x+=4) {
      const u = x+layer*113;
      const y = 345+layer*38+Math.sin(u/55)*26+Math.cos(u/17)*13+Math.sin(u/5)*4;
      c.fillStyle = ['#243458','#141e3e','#080f23'][layer];
      c.fillRect(x,Math.floor(y/4)*4,4,480);
    }
  }
  c.fillStyle = '#080f23'; c.fillRect(0,450,640,30);
  c.fillStyle = tint; c.fillRect(0,454,640,2);
  for (let i=0;i<40;i++) c.fillRect(i*16,456,2,i%5 ? 4 : 9);
}

function drawSky() {
  if (sector !== state.wave) paintSky(state.wave);
  context.drawImage(sky,0,0);
  for (let i=1;i<=145;i++) {
    const x = i*379%640;
    const y = (i*i*71%311 + state.time*(i%3+1)*3)%311;
    context.fillStyle = i%5 ? '#b2c9ff65' : '#f6faffbf';
    context.fillRect(x,y,1+i%2,1+i%2);
    if (!(i%17)) context.fillRect(x-2,y,6,1);
  }
}

function drawCarrier(boss) {
  const {x,y,hp,max,timer} = boss;
  context.save();
  context.translate(Math.round(x),y);
  context.fillStyle = '#ff77b2';
  context.fillRect(0,17,112,15);
  context.fillRect(12,9,88,26);
  context.fillRect(32,0,48,40);
  context.fillStyle = '#401648';
  context.fillRect(6,19,100,9);
  context.fillStyle = timer < .42 ? '#fffab8' : '#ef506d';
  for (const dx of [14,56,98]) context.fillRect(dx-5,22,10,17);
  context.fillStyle = '#fff2ff';
  context.fillRect(40,5,32,6);
  context.fillRect(0,-10,112*hp/max,4);
  context.restore();
}

function render() {
  drawSky();
  drawShields();
  drawEnemies();
  if (reactor.boss) drawCarrier(reactor.boss);
  drawPlayer();
  drawShots();
  drawExplosions();
  if (reactor.pulse) {
    context.strokeStyle = '#9effed';
    context.lineWidth = 5*reactor.pulse;
    context.beginPath();
    context.arc(player.position.x+20,440,(.55-reactor.pulse)*1350,0,2*Math.PI);
    context.stroke();
  }
  drawCrtOverlay();
  context.fillStyle = '#cbe6ff';
  context.font = 'bold 15px monospace';
  context.fillText(reactor.boss ? 'CARRIER' : `HOSTILES  ${enemies.length}`,16,25);
  if (enhanced) {
    context.fillStyle = reactor.boost ? '#ffe986' : '#82ffde';
    context.fillText(reactor.boost ? `BOOST ${reactor.boost.toFixed(1)}s` : `CHARGE ${reactor.charge}/8`,520,25);
  }
  if (!state.running || state.paused) {
    context.fillStyle = '#050b20e8';
    context.fillRect(0,244,640,62);
    context.fillStyle = '#ecfaff';
    context.textAlign = 'center';
    context.font = 'bold 23px monospace';
    context.fillText(state.gameOver ? `GAME OVER  /  ${state.score}` : state.paused ? 'PAUSED' : 'PRESS FIRE TO LAUNCH',320,282);
    context.textAlign = 'start';
  }
}
