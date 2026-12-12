// One world unit per cell. X follows traffic, Z increases towards the start.
// Rebuild: nix develop -c arcade-bundle frogger/isometric.js --minify --outfile=frogger/isometric.bundle.js
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink = 0x202341;
const cream = 0xfff8d0;
const lime = 0xacff2e;

// Bake the little painted pieces into one draw call per toy. Reuse the
// resulting geometries for every copy in a lane, including after a reset.
function sculpt(paint) {
  const parts = [];
  function add(geometry, color, x, y, z, w, h, d, tilt = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.scale(w, h, d).rotateZ(tilt).translate(x, y, z);
    const rgb = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  paint({
    box(color, x, y, z, w, h, d, r = 0) {
      const shape = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
      add(shape, color, x, y, z, 1, 1, 1);
    },
    oval(color, x, y, z, w, h, d) {
      add(new T.SphereGeometry(0.5, 12, 8), color, x, y, z, w, h, d);
    },
    roll(color, x, y, z, diameter, length, axis = 'y') {
      const g = new T.CylinderGeometry(diameter / 2, diameter / 2, length, 14);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      if (axis === 'x') g.rotateZ(Math.PI / 2);
      add(g, color, x, y, z, 1, 1, 1);
    },
    leaf(color, x, y, z, w, h, d, tilt) {
      add(new T.DodecahedronGeometry(0.5), color, x, y, z, w, h, d, tilt);
    },
  });
  return mergeGeometries(parts);
}

function landscape({ box, leaf, roll }, size, homes) {
  let seed = 42;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const mid = size / 2;
  // A cutaway island with a translucent-looking band of turquoise at the river edge.
  box(0x49375c, mid, -0.7, mid, size, 0.48, size + 1.6, 0.2);
  box(0xa85849, mid, -0.44, mid, size + 0.015, 0.25, size + 1.62, 0.07);
  box(0x0787bb, mid, -0.24, 3.5, size + 0.03, 0.32, 5);
  box(0x25d9e0, mid, -0.115, 3.5, size + 0.05, 0.07, 5);
  box(0x20c1dc, mid, -0.07, 3.5, size + 0.07, 0.04, 5);
  for (const [row, depth] of [[0.1, 1.8], [6.5, 1], [13.4, 2.8]]) {
    box(0xd9824a, mid, -0.22, row, size + 0.03, 0.37, depth + 0.04);
    box(0x32985d, mid, -0.02, row, size + 0.05, 0.19, depth + 0.06, 0.05);
    box(0x86db56, mid, 0.09, row, size + 0.07, 0.09, depth + 0.08, 0.04);
    for (let i = 0; i < depth * 16; i++) {
      const x = 0.12 + random() * (size - 0.24);
      const z = row + (random() - 0.5) * (depth - 0.25);
      box(i % 2 ? 0xabe954 : 0x6ac450, x, 0.14, z, 0.16, 0.015, 0.08);
    }
  }
  box(0x30334d, mid, -0.18, 9.5, size + 0.03, 0.36, 5);
  for (let z = 7; z < 12; z++) {
    if (z % 2) box(0x3d415c, mid, 0, z + 0.5, size, 0.01, 1);
    if (z > 7) for (let x = 0.5; x < size; x++) box(0xabb4ca, x, 0.01, z, 0.53, 0.01, 0.055);
  }
  for (const z of [7, 12]) {
    for (let x = 0; x < size; x++) {
      box(x % 2 ? cream : 0xffae45, x + 0.5, 0.073, z, 0.99, 0.14, 0.14);
    }
  }
  for (const x of homes) {
    roll(0x165b71, x + 0.5, 0.14, 0.5, 0.98, 0.05);
    roll(0xfffba0, x + 0.5, 0.17, 0.5, 0.87, 0.05);
    roll(0x33b96d, x + 0.5, 0.2, 0.5, 0.73, 0.04);
  }
  // Keep the tall canopy behind the goals, never between the camera and a lane.
  for (const x of [0.55, 2.88, 5.75, 8.82, 11.1, 13.4]) {
    const h = 0.83 + random() * 0.6;
    roll(0x975538, x, 0.54, -0.32, 0.23, 0.92);
    leaf(0x148966, x, h - 0.1, -0.32, 1.42, 1.24, 1.3);
    leaf(0x52c943, x, h + 0.25, -0.32, 1.35, 1.47, 1.22, 0.35);
    leaf(0x96e148, x + 0.2, h + 0.54, -0.22, 0.88, 0.84, 0.8);
  }
  for (const z of [-0.24, 14.44]) {
    for (let x = 0.3; x < size; x += 0.44) {
      leaf(random() > 0.5 ? 0x1ca66b : 0x51b847, x, 0.19, z, 0.72, 0.3 + random() * 0.43, 0.64);
      if (random() < 0.55) leaf(random() > 0.5 ? 0xff78a2 : 0xffda42, x, 0.44, z, 0.23, 0.22, 0.23);
    }
  }
  for (const x of [0.26, 13.74]) {
    for (const z of [6.4, 12.42]) {
      roll(ink, x, 0.4, z, 0.11, 0.56);
      roll(cream, x, 0.5, z, 0.12, 0.16);
      roll(0xff7831, x, 0.7, z, 0.18, 0.12);
    }
  }
}

function car({ box, roll, oval }, width, truck, color) {
  const cab = truck ? width * 0.29 : -0.05;
  const roof = truck ? width * 0.32 : width * 0.56;
  oval(0x202238, 0, 0.012, 0, width * 1.03, 0.015, 0.89);
  box(color, 0, 0.29, 0, width - 0.08, 0.34, 0.73, 0.1);
  box(0x214064, cab, 0.51, 0, roof, 0.34, 0.62, 0.11);
  box(color, cab, 0.684, 0, roof * 0.91, 0.105, 0.61, 0.05);
  if (truck) {
    box(cream, -width * 0.19, 0.57, 0, width * 0.54, 0.69, 0.78, 0.07);
    box(color, -width * 0.19, 0.55, 0, width * 0.55, 0.13, 0.8);
  }
  for (const side of [-1, 1]) {
    box(0x83d9ff, cab, 0.55, side * 0.31, roof * 0.68, 0.12, 0.016);
    box(color, cab - 0.06, 0.54, side * 0.321, 0.067, 0.21, 0.022);
    box(cream, width / 2 - 0.04, 0.32, side * 0.22, 0.06, 0.12, 0.14);
    box(0xff3453, -width / 2 + 0.04, 0.28, side * 0.22, 0.06, 0.11, 0.13);
    for (const x of [-0.29, 0.29]) {
      roll(ink, width * x, 0.164, side * 0.33, 0.33, 0.14, 'z');
      roll(0xc0d6e7, width * x, 0.164, side * 0.41, 0.15, 0.03, 'z');
    }
  }
}

function raft({ roll, box, oval, leaf }, width, turtles) {
  oval(0x0b99bb, 0, -0.043, 0, width + 0.1, 0.01, 0.89);
  if (turtles) {
    for (const x of [-width / 4, width / 4]) {
      for (const side of [-1, 1]) {
        for (const dx of [-0.24, 0.24]) oval(0x269f95, x + dx, 0, side * 0.32, 0.23, 0.14, 0.27);
      }
      oval(0x63eb97, x + 0.4, 0.09, 0, 0.31, 0.31, 0.32);
      oval(0xffe077, x, 0.06, 0, 0.85, 0.24, 0.76);
      oval(0x157f70, x, 0.13, 0, 0.76, 0.38, 0.71);
      leaf(0x50c377, x, 0.27, 0, 0.46, 0.17, 0.43);
      for (const s of [-1, 1]) oval(ink, x + 0.45, 0.18, s * 0.108, 0.07, 0.07, 0.07);
    }
  } else {
    roll(0xbc602d, 0, 0.01, 0, 0.68, width, 'x');
    for (const side of [-1, 1]) {
      roll(0xffbf66, side * width / 2, 0.01, 0, 0.54, 0.02, 'x');
      roll(0xb76538, side * width / 2, 0.01, 0, 0.28, 0.03, 'x');
      roll(0x854021, side * width * 0.36, 0.01, 0, 0.7, 0.09, 'x');
      box(0xe79242, 0, 0.295, side * 0.16, width * 0.65, 0.04, 0.07);
    }
  }
}

function frogToy({ oval }) {
  oval(0x65d824, 0, 0.3, 0, 0.78, 0.6, 0.68);
  oval(0xfff58c, 0, 0.29, 0.2, 0.57, 0.47, 0.37);
  oval(lime, 0, 0.55, 0.06, 0.92, 0.56, 0.74);
  for (const side of [-1, 1]) {
    oval(0x7bec22, side * 0.37, 0.15, -0.1, 0.34, 0.29, 0.4);
    oval(lime, side * 0.29, 0.08, 0.27, 0.28, 0.15, 0.29);
    oval(lime, side * 0.25, 0.78, 0.1, 0.45, 0.48, 0.45);
    oval(0xffffff, side * 0.25, 0.82, 0.18, 0.38, 0.4, 0.38);
    oval(ink, side * 0.23, 0.89, 0.29, 0.24, 0.26, 0.22);
    oval(0xffffff, side * 0.23 - 0.03, 0.97, 0.36, 0.075, 0.08, 0.08);
    oval(0xff8759, side * 0.28, 0.58, 0.34, 0.13, 0.09, 0.09);
  }
  oval(ink, 0, 0.52, 0.415, 0.21, 0.07, 0.04);
}

function blossom({ oval, leaf }) {
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    leaf(0xff5797, Math.sin(a) * 0.18, 0.31, Math.cos(a) * 0.18, 0.3, 0.26, 0.31);
  }
  oval(0xffe341, 0, 0.43, 0, 0.31, 0.23, 0.31);
}

window.createFroggerView = function (canvas, size, homes, cell) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Clip entering and exiting toys at exactly the same edges as the classic canvas.
  renderer.localClippingEnabled = true;
  const laneMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    clippingPlanes: [new T.Plane(new T.Vector3(1, 0, 0), 0), new T.Plane(new T.Vector3(-1, 0, 0), size)],
    clipShadows: true,
  });
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-11, 11, 8, -8, 0.1, 80);
  const center = new T.Vector3(size / 2, 0.32, size / 2);
  // The straight view looks down the Z axis, keeping each keyboard hop on
  // one screen axis. Aim slightly higher to fit the canopy behind the homes.
  const straightCenter = new T.Vector3(size / 2, 0.75, size / 2);
  const sun = new T.DirectionalLight(0xfff0ce, 2.12);
  sun.position.set(6, 15, -5).add(center);
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 32 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  sun.shadow.intensity = 0.65;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfffaff, 0xffc1bd, 1.92));
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  function place(shape, x = 0, y = 0, z = 0, finish = material) {
    const toy = new T.Mesh(shape, finish);
    toy.castShadow = true;
    toy.receiveShadow = true;
    toy.position.set(x, y, z);
    scene.add(toy);
    return toy;
  }
  place(sculpt(parts => landscape(parts, size, homes)));
  const foam = sculpt(({ box }) => {
    for (let i = 0; i < 85; i++) {
      box(i % 3 ? 0x70edff : 0xd5ffff, (i * 3.748) % size, -0.035, 1.05 + (i * 1.43) % 4.9, 0.12 + (i % 5) * 0.077, 0.01, 0.036);
    }
  });
  const ripples = place(foam, 0, 0, 0, laneMaterial);
  ripples.castShadow = false;
  const frogShape = sculpt(frogToy);
  const flower = sculpt(blossom);
  const targets = homes.map(column => {
    const target = place(flower, column + 0.5, 0, 0.5);
    return target;
  });
  const player = place(frogShape);
  const marker = place(new T.ConeGeometry(0.19, 0.32, 5), 0, 0, 0);
  marker.material = new T.MeshBasicMaterial({ color: 0xfff436 });
  marker.castShadow = false;
  marker.rotation.z = Math.PI;
  const shadow = place(sculpt(({ oval }) => oval(0x375539, 0, 0, 0, 0.83, 0.025, 0.76)));
  const toys = [];
  const paint = [0xff4864, 0x43ceff, 0xffbb22, 0xc783ff];
  function build(lanes) {
    for (const lane of lanes) {
      const width = lane.items[0].width / cell;
      const road = lane.type === 'truck' || lane.type === 'car';
      const shapes = road ? paint.map(color => sculpt(p => car(p, width, lane.type === 'truck', color)))
        : [sculpt(p => raft(p, width, lane.type === 'turtle'))];
      const copies = lane.items.map((_, i) => {
        const toy = place(shapes[(i + lane.row) % shapes.length], 0, 0, lane.row + 0.5, laneMaterial);
        if (lane.speed < 0) toy.rotation.y = Math.PI;
        return toy;
      });
      toys.push(copies);
    }
  }

  let clock = 0;
  let runner;
  let hop = 0;
  let dx = 0;
  let dz = 0;
  let dirty = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const resize = new ResizeObserver(() => { dirty = true; });
  resize.observe(canvas);
  return {
    setCamera(diagonal) {
      const target = diagonal ? center : straightCenter;
      if (diagonal) camera.position.set(18, 21, 18);
      else camera.position.set(0, 25, 22);
      camera.position.add(target);
      camera.lookAt(target);
      camera.zoom = diagonal ? 1 : 1.1;
      camera.updateProjectionMatrix();
      player.rotation.y = diagonal ? Math.PI / 4 : 0;
      targets.forEach(home => { home.rotation.y = player.rotation.y; });
      dirty = true;
      hop = 0;
    },
    hop(direction) {
      if (reduced.matches) return;
      dx = direction.column;
      dz = direction.row;
      hop = 1;
    },
    draw(frog, platforms, vehicles, filled, dt) {
      if (!dirty && !dt && runner === frog) return;
      if (dirty) {
        const width = Math.min(1800, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
        if (!width) return;
        renderer.setSize(width, Math.round(width * 8 / 11), false);
        dirty = false;
      }
      clock += dt;
      const lanes = [...platforms, ...vehicles];
      if (!toys.length) build(lanes);
      lanes.forEach((lane, i) => lane.items.forEach((item, j) => {
        const toy = toys[i][j];
        toy.visible = item.x < size * cell && item.x + item.width > 0;
        toy.position.x = (item.x + item.width / 2) / cell;
      }));
      targets.forEach((target, i) => {
        const full = filled.has(homes[i]);
        target.geometry = full ? frogShape : flower;
        target.position.y = full ? 0.22 : 0;
        target.scale.setScalar(full ? 0.8 : 1);
      });
      ripples.position.x = reduced.matches ? 0 : Math.sin(clock * 2) * 0.28;
      if (runner !== frog) hop = 0;
      runner = frog;
      hop = Math.max(0, hop - dt / 0.115);
      const jump = Math.sin(Math.PI * hop);
      const ground = platforms.some(lane => lane.row === frog.row) ? 0.32 : frog.row >= 7 && frog.row <= 11 ? 0.02 : 0.15;
      const x = frog.x / cell + 0.5;
      const z = frog.row + 0.5;
      shadow.position.set(x, ground, z);
      player.position.set(x - dx * hop * 0.65, ground + 0.58 * jump, z - dz * hop * 0.65);
      player.scale.y = 1 + jump * 0.13;
      marker.position.set(x, ground + 1.43 + jump * 0.45, z);
      renderer.render(scene, camera);
    },
  };
};
