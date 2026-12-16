(() => {
const columns = 10;
const rows = 20;
const tetrominoes = {
  I: {
    color: "#4fc3f7",
    shape: [[1, 1, 1, 1]],
  },
  J: {
    color: "#5c6bc0",
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
  },
  L: {
    color: "#ffb74d",
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
  },
  O: {
    color: "#fff176",
    shape: [
      [1, 1],
      [1, 1],
    ],
  },
  S: {
    color: "#81c784",
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
  },
  T: {
    color: "#ba68c8",
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
  },
  Z: {
    color: "#e57373",
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
  },
};

const scoreTable = [0, 100, 300, 500, 800];

function shuffleBag(types) {
  const bagItems = [...types];
  for (let index = bagItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [bagItems[index], bagItems[swapIndex]] = [bagItems[swapIndex], bagItems[index]];
  }
  return bagItems;
}

function cloneShape(shape) {
  return shape.map((row) => [...row]);
}

function createPiece(type) {
  const { shape, color } = tetrominoes[type];
  const clonedShape = cloneShape(shape);
  return {
    type,
    shape: clonedShape,
    color,
    row: 0,
    column: Math.floor((columns - clonedShape[0].length) / 2),
  };
}

function rotateClockwise(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

class FallingBlocks {
  hasCollision(piece, rowOffset, columnOffset, shape) {
    return shape.some((row, rowIndex) =>
      row.some((value, columnIndex) => {
        if (!value) {
          return false;
        }
        const nextRow = piece.row + rowIndex + rowOffset;
        const nextColumn = piece.column + columnIndex + columnOffset;
        if (nextColumn < 0 || nextColumn >= columns || nextRow >= rows) {
          return true;
        }
        if (nextRow < 0) {
          return false;
        }
        return this.board[nextRow][nextColumn];
      })
    );
  }
  
  constructor(mode = "classic", assist = false) {
    this.mode = mode;
    this.assist = assist;
    this.board = Array.from({length: rows}, () => Array(columns).fill(null));
    this.queue = shuffleBag(Object.keys(tetrominoes));
    this.score = this.lines = this.elapsed = this.combo = 0;
    this.level = 1;
    this.held = null;
    this.result = null;
    this.spawn();
  }

  spawn(type) {
    if (!type) {
      type = this.queue.shift();
      if (this.queue.length < 3) this.queue.push(...shuffleBag(Object.keys(tetrominoes)));
    }
    this.piece = createPiece(type);
    this.gravity = this.lock = this.resets = 0;
    this.usedHold = false;
    if (this.blocked()) this.result = "Game over";
  }

  blocked(dy = 0, dx = 0, shape = this.piece.shape) {
    return this.hasCollision(this.piece, dy, dx, shape);
  }

  distance() {
    let n = 0;
    while (!this.blocked(n + 1)) n++;
    return n;
  }

  act(action) {
    if (this.result) return;
    const p = this.piece;
    if (action === "hold") {
      if (!this.assist || this.usedHold) return;
      this.spawn(this.held);
      this.held = p.type;
      this.usedHold = true;
    } else if (action === "drop") {
      const n = this.distance();
      p.row += n;
      this.score += n * 2;
      this.place();
    } else if (action === "down") {
      if (this.blocked(1)) return;
      p.row++;
      this.score++;
      this.gravity = 0;
    } else {
      const grounded = this.blocked(1);
      if (action === "left" || action === "right") {
        const dx = action === "left" ? -1 : 1;
        if (this.blocked(0, dx)) return;
        p.column += dx;
      } else {
        let shape = rotateClockwise(p.shape);
        if (action === "ccw") shape = rotateClockwise(rotateClockwise(shape));
        const offsets = [0,-1,1,-2,2];
        if (p.type === 'I' && p.column === 9) offsets.push(-3);
        const kick = offsets.find(x => !this.blocked(0, x, shape));
        if (kick === undefined) return;
        p.column += kick;
        p.shape = shape;
      }
      if (grounded && this.resets++ < 15) this.lock = 0;
    }
    return true;
  }

  place() {
    const p = this.piece;
    p.shape.forEach((row,y) => row.forEach((v,x) => {
      if (v) this.board[p.row+y][p.column+x] = p.color;
    }));
    const cleared = [];
    this.board = this.board.filter((row,y) => {
      if (!row.every(Boolean)) return true;
      cleared.push(y);
      return false;
    });
    const count = cleared.length;
    while (this.board.length < rows) this.board.unshift(Array(columns).fill(null));
    this.combo = count ? this.combo + 1 : 0;
    const points = (scoreTable[count] + 50 * Math.max(0,this.combo-1)) * this.level;
    this.score += points;
    this.lines += count;
    const level = 1 + Math.floor(this.lines / 10);
    this.effect = {piece:p, cleared, points, levelUp:level > this.level, time:this.elapsed};
    this.level = level;
    if (this.mode === "sprint" && this.lines >= 40) this.result = "Sprint complete";
    else this.spawn();
  }

  tick(ms) {
    while (ms > 0 && !this.result) {
      const timed = this.mode === "rush";
      const grounded = this.blocked(1);
      const interval = Math.max(120,800 - (this.level-1)*60);
      const step = Math.min(ms, grounded ? 500-this.lock : interval-this.gravity,
        timed ? 90000-this.elapsed : Infinity);
      ms -= step;
      this.elapsed += step;
      if (timed && this.elapsed >= 90000) this.result = "Time up";
      else if (grounded) {
        this.lock += step;
        if (this.lock >= 500) this.place();
      } else {
        this.gravity += step;
        if (this.gravity >= interval) {
          this.piece.row++;
          this.gravity = this.lock = 0;
        }
      }
    }
  }
}
Object.assign(globalThis, {FallingBlocks, tetrominoes});
})();
