export class AtlasMap {
  constructor(element, terrainCanvas, trailCanvas, pins, route) {
    this.element = element;
    this.terrain = terrainCanvas;
    this.trail = trailCanvas;
    this.pins = pins;
    this.route = route;
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.arrived = -1;
    this.progress = 1;
    this.frame = 0;
    new ResizeObserver(() => this.resize()).observe(element);
    this.resize();
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.element;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    this.width = width;
    this.height = height;
    for (const canvas of [this.terrain, this.trail]) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext("2d").setTransform(scale, 0, 0, scale, 0, 0);
    }
    this.drawTerrain();
    this.layout();
  }

  layout() {
    this.mobile = matchMedia("(max-width: 760px)").matches;
    this.overview = this.element.dataset.mode === "overview";
    this.pins.forEach((pin, index) => {
      const [x, y] = this.project(this.route[index].point);
      pin.style.left = `${x}px`;
      pin.style.top = `${y}px`;
    });
    this.drawTrail();
  }

  project([x, y]) {
    if (this.mobile) {
      const top = this.overview ? 0.26 : 0.48;
      return [this.width * (0.055 + x * 0.89), this.height * (top + y * (0.96 - top))];
    }
    const left = this.overview ? 0.08 : 0.41;
    return [this.width * (left + x * (0.98 - left)), this.height * (0.08 + y * 0.84)];
  }

  setProgress(arrived, animate) {
    cancelAnimationFrame(this.frame);
    this.arrived = arrived;
    this.progress = 1;
    if (animate && arrived > 0 && !this.motion.matches) {
      this.progress = 0;
      const start = performance.now();
      const draw = (now) => {
        const time = Math.min((now - start) / 610, 1);
        this.progress = 1 - (1 - time) ** 3;
        this.drawTrail();
        if (time < 1) this.frame = requestAnimationFrame(draw);
      };
      this.frame = requestAnimationFrame(draw);
    }
    this.layout();
  }

  segment(index) {
    const points = [this.route[index - 1].point, ...this.route[index].bends, this.route[index].point];
    const mapped = points.map((point) => this.project(point));
    const length = mapped.slice(1).reduce((total, [x, y], i) => {
      return total + Math.hypot(x - mapped[i][0], y - mapped[i][1]);
    }, 0);
    return { mapped, length };
  }

  drawTrail() {
    const context = this.trail.getContext("2d");
    context.clearRect(0, 0, this.width, this.height);
    context.lineCap = "round";
    context.lineJoin = "round";

    const trace = (points) => {
      context.beginPath();
      context.moveTo(...points[0]);
      points.slice(1).forEach((point) => context.lineTo(...point));
    };

    if (this.arrived === -1) {
      context.strokeStyle = "#e8be7d88";
      context.lineWidth = 1.2;
      context.setLineDash([2, 6]);
      trace([[0.06, 0.76], [0.15, 0.72], [0.21, 0.66], [0.28, 0.65], this.route[0].point].map((point) => this.project(point)));
      context.stroke();
      context.setLineDash([]);
      return;
    }

    for (let i = 1; i <= this.arrived; i++) {
      const { mapped, length } = this.segment(i);
      const visible = i === this.arrived ? length * this.progress : length;
      if (visible <= 0) continue;
      context.strokeStyle = "#e8b477";
      context.lineWidth = 1.6;
      context.shadowColor = "#f3b97288";
      context.shadowBlur = 8;
      context.setLineDash([visible, length + 12]);
      trace(mapped);
      context.stroke();
    }

    context.shadowBlur = 0;
    if (this.arrived + 1 < this.route.length && this.progress >= 0.87) {
      const { mapped } = this.segment(this.arrived + 1);
      context.strokeStyle = "#e8be7d92";
      context.lineWidth = 1.2;
      context.setLineDash([2, 7]);
      trace(mapped);
      context.stroke();
    }
    context.setLineDash([]);
  }

  drawTerrain() {
    const { width, height } = this;
    const context = this.terrain.getContext("2d");
    context.fillStyle = "#172725";
    context.fillRect(0, 0, width, height);

    const wash = context.createRadialGradient(width * 0.74, height * 0.49, 10, width * 0.74, height * 0.49, width * 0.7);
    wash.addColorStop(0, "#394f43");
    wash.addColorStop(0.55, "#263c34");
    wash.addColorStop(1, "#172724");
    context.fillStyle = wash;
    context.fillRect(0, 0, width, height);

    const grid = Math.max(34, width / 22);
    context.strokeStyle = "#8ca59a13";
    context.lineWidth = 0.75;
    context.beginPath();
    for (let x = 12; x < width; x += grid) {
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let y = 12; y < height; y += grid) {
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();

    this.drawContours(context);

    let seed = 789;
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const specks = Math.min(36000, width * height / 18);
    for (const color of ["#c3d1b913", "#081b182a"]) {
      context.fillStyle = color;
      context.beginPath();
      for (let i = 0; i < specks / 2; i++) {
        context.rect(random() * width, random() * height, 0.5 + random() * 1.6, 0.6 + random());
      }
      context.fill();
    }
  }

  drawContours(context) {
    const { width, height } = this;
    const columns = Math.ceil(width / 7) + 1;
    const rows = Math.ceil(height / 7) + 1;
    const dx = width / (columns - 1);
    const dy = height / (rows - 1);
    const peaks = [
      [0.23, 0.15, 0.13, 0.20, 0.68], [0.49, 0.17, 0.13, 0.23, 1.08],
      [0.69, 0.35, 0.14, 0.20, 1.58], [0.92, 0.18, 0.16, 0.15, 1.31],
      [0.97, 0.63, 0.14, 0.19, 1.58], [0.66, 0.88, 0.18, 0.24, 1.42],
      [0.40, 0.78, 0.16, 0.22, 0.93], [0.09, 0.67, 0.13, 0.21, 0.71],
    ];
    const altitude = (x, y) => {
      const px = x + Math.sin(y * 12 + x * 8) * 0.032 + Math.sin(y * 28 - x * 17) * 0.012;
      const py = y + Math.cos(x * 11 - y * 6) * 0.049 + Math.cos(x * 24 + y * 21) * 0.021;
      const mass = peaks.reduce((sum, [cx, cy, rx, ry, elevation]) => {
        const distance = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
        return sum + elevation * Math.exp(-distance);
      }, 0);
      return mass + Math.sin(x * 32 + y * 21) * Math.cos(y * 23) * 0.038;
    };

    const values = Array.from({ length: rows }, (_, row) => {
      return Array.from({ length: columns }, (_, column) => altitude(column / (columns - 1), row / (rows - 1)));
    });
    for (let line = 2; line <= 42; line++) {
      const level = line * 0.044;
      context.strokeStyle = line % 5 === 0 ? "#b8c7a94b" : "#a9bb9b2f";
      context.lineWidth = line % 5 === 0 ? 0.95 : 0.65;
      context.beginPath();
      for (let row = 0; row < rows - 1; row++) {
        for (let column = 0; column < columns - 1; column++) {
          const topLeft = values[row][column];
          const topRight = values[row][column + 1];
          const bottomRight = values[row + 1][column + 1];
          const bottomLeft = values[row + 1][column];
          if (level < Math.min(topLeft, topRight, bottomRight, bottomLeft) || level >= Math.max(topLeft, topRight, bottomRight, bottomLeft)) continue;
          const intersections = [];
          const cross = (a, b, ax, ay, bx, by) => {
            if ((a <= level) === (b <= level)) return;
            const t = (level - a) / (b - a);
            intersections.push([(column + ax + (bx - ax) * t) * dx, (row + ay + (by - ay) * t) * dy]);
          };
          cross(topLeft, topRight, 0, 0, 1, 0);
          cross(topRight, bottomRight, 1, 0, 1, 1);
          cross(bottomRight, bottomLeft, 1, 1, 0, 1);
          cross(bottomLeft, topLeft, 0, 1, 0, 0);
          for (let i = 0; i + 1 < intersections.length; i += 2) {
            context.moveTo(...intersections[i]);
            context.lineTo(...intersections[i + 1]);
          }
        }
      }
      context.stroke();
    }
  }
}
