const BIRTH_DATE = new Date("1995-03-31T00:00:00-04:00");
const timerEl = document.getElementById("timer");
const refreshBtn = document.getElementById("refresh-btn");

function updateTimer() {
  const now = new Date();
  const diffMs = now.getTime() - BIRTH_DATE.getTime();

  const totalSeconds = Math.floor(diffMs / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  const totalYears = Math.floor(totalDays / 365.2425);
  const remainingDays = Math.floor(totalDays - totalYears * 365.2425);
  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;
  const remainingSeconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, "0");

  timerEl.innerHTML =
    `<span class="hl">${totalYears}</span>y ` +
    `<span class="hl">${remainingDays}</span>d ` +
    `<span class="hl">${pad(remainingHours)}</span>h ` +
    `<span class="hl">${pad(remainingMinutes)}</span>m ` +
    `<span class="hl">${pad(remainingSeconds)}</span>s`;
}

updateTimer();
setInterval(updateTimer, 1000);

refreshBtn.addEventListener("click", () => {
  const answer = document.getElementById("answer");
  const original = answer.textContent;

  answer.style.transition = "opacity 0.2s ease";
  answer.style.opacity = "0";

  setTimeout(() => {
    answer.textContent = "Checking...";
    answer.style.opacity = "1";

    setTimeout(() => {
      answer.style.opacity = "0";
      setTimeout(() => {
        answer.textContent = original;
        answer.style.opacity = "1";
      }, 300);
    }, 800);
  }, 200);
});

const ASCII_CHARS = "@#Oo*+.: ";

function initAsciiGrid() {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const asciiCanvas = document.getElementById("ascii-grid");
  if (!asciiCanvas || prefersReducedMotion.matches) return;

  const ctx = asciiCanvas.getContext("2d");
  if (!ctx) return;

  let logicalW = 0;
  let logicalH = 0;
  let cell = 12;
  let cols = 0;
  let rows = 0;

  let targetX = 0;
  let targetY = 0;
  let posX = 0;
  let posY = 0;

  const ease = 0.11;
  const haloRadius = 0.26;

  function resize() {
    logicalW = window.innerWidth;
    logicalH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    asciiCanvas.width = Math.floor(logicalW * dpr);
    asciiCanvas.height = Math.floor(logicalH * dpr);
    asciiCanvas.style.width = `${logicalW}px`;
    asciiCanvas.style.height = `${logicalH}px`;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    cell = Math.max(10, Math.min(14, Math.floor(logicalW / 72)));
    cols = Math.ceil(logicalW / cell);
    rows = Math.ceil(logicalH / cell);

    const fontPx = Math.max(9, Math.min(12, cell - 2));
    ctx.font = `600 ${fontPx}px ui-monospace, "Cascadia Code", "JetBrains Mono", monospace`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    targetX = Math.min(targetX, logicalW);
    targetY = Math.min(targetY, logicalH);
  }

  function draw() {
    ctx.clearRect(0, 0, logicalW, logicalH);

    const maxR = Math.hypot(logicalW, logicalH) * haloRadius;

    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const cx = (i + 0.5) * cell;
        const cy = (j + 0.5) * cell;
        const d = Math.hypot(cx - posX, cy - posY);
        let t = maxR > 0 ? Math.min(1, d / maxR) : 0;
        t = Math.pow(t, 0.88);

        const n = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
        const frac = n - Math.floor(n);
        t = Math.min(1, Math.max(0, t + (frac - 0.5) * 0.12));

        const charIdx = Math.floor(t * (ASCII_CHARS.length - 1));
        const ch = ASCII_CHARS[charIdx];
        const alpha = 0.18 + (1 - t) * 0.42;
        ctx.fillStyle = `rgba(236, 242, 255, ${alpha})`;
        ctx.fillText(ch, cx, cy);
      }
    }
  }

  function tick() {
    posX += (targetX - posX) * ease;
    posY += (targetY - posY) * ease;
    draw();
    requestAnimationFrame(tick);
  }

  resize();
  targetX = logicalW / 2;
  targetY = logicalH / 2;
  posX = targetX;
  posY = targetY;

  window.addEventListener(
    "pointermove",
    (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
    },
    { passive: true },
  );

  document.documentElement.addEventListener(
    "mouseleave",
    () => {
      targetX = logicalW / 2;
      targetY = logicalH / 2;
    },
    { passive: true },
  );

  window.addEventListener(
    "resize",
    () => {
      resize();
    },
    { passive: true },
  );

  requestAnimationFrame(tick);
}

initAsciiGrid();

const canvas = document.getElementById("shader-canvas");
const gl = canvas.getContext("webgl", {
  antialias: true,
  alpha: false,
  premultipliedAlpha: false,
});

if (!gl) {
  document.body.style.background =
    "radial-gradient(circle at 50% 18%, #ffffff 0%, #a8c4ff 32%, #7a9cff 58%, #5c6fd4 82%, #4a56b8 100%)";
} else {
  const vertexSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;

    void main() {
      v_uv = a_position * 0.5 + 0.5;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;

    varying vec2 v_uv;
    uniform vec2 u_resolution;
    uniform vec2 u_pointer;
    uniform float u_time;

    mat2 rotate2d(float angle) {
      float s = sin(angle);
      float c = cos(angle);
      return mat2(c, -s, s, c);
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);

      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));

      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.55;

      for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p);
        p = rotate2d(0.55) * p * 2.03 + vec2(4.2, 2.7);
        amplitude *= 0.52;
      }

      return value;
    }

    vec3 palette(float t) {
      vec3 a = vec3(0.38, 0.58, 0.98);
      vec3 b = vec3(0.22, 0.18, 0.26);
      vec3 c = vec3(0.48, 0.36, 0.52);
      vec3 d = vec3(0.62, 0.24, 0.82);
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec2 uv = v_uv;
      vec2 st = (gl_FragCoord.xy * 2.0 - u_resolution.xy) / min(u_resolution.x, u_resolution.y);
      vec2 pointer = (u_pointer * 2.0 - 1.0) * vec2(u_resolution.x / min(u_resolution.x, u_resolution.y), 1.0);

      vec2 flow = st;
      flow += 0.18 * vec2(
        sin(u_time * 0.38 + st.y * 2.4),
        cos(u_time * 0.31 + st.x * 2.1)
      );

      vec2 pointerDelta = st - pointer;
      float pointerField = exp(-3.8 * dot(pointerDelta, pointerDelta));
      flow += pointerField * normalize(pointerDelta + vec2(0.001)) * -0.16;

      float n1 = fbm(flow * 1.8 + vec2(0.0, u_time * 0.08));
      float n2 = fbm(flow * 2.9 - vec2(u_time * 0.05, 0.0));
      float n3 = fbm(flow * 4.0 + vec2(4.0, -2.0) + n1 * 0.9);

      float mixValue = n1 * 0.58 + n2 * 0.27 + n3 * 0.15;
      vec3 color = palette(mixValue + length(st) * 0.05 - u_time * 0.01);

      float glow = pointerField * 0.55;
      color += vec3(0.32, 0.26, 0.42) * glow;

      color = mix(color, vec3(0.97, 0.98, 1.0), 0.12);
      float vignette = smoothstep(1.78, 0.28, length(st));
      color *= vignette;
      color += vec3(0.05, 0.07, 0.12);

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "Shader failed to compile.");
    }

    return shader;
  }

  const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || "Program failed to link.");
  }

  gl.useProgram(program);

  const positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([
      -1, -1,
      1, -1,
      -1, 1,
      -1, 1,
      1, -1,
      1, 1,
    ]),
    gl.STATIC_DRAW,
  );

  const positionLocation = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

  const uniformLocations = {
    resolution: gl.getUniformLocation(program, "u_resolution"),
    pointer: gl.getUniformLocation(program, "u_pointer"),
    time: gl.getUniformLocation(program, "u_time"),
  };

  const pointer = { x: 0.5, y: 0.5 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.floor(window.innerWidth * dpr);
    const height = Math.floor(window.innerHeight * dpr);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }

  function updatePointer(clientX, clientY) {
    pointer.x = clientX / window.innerWidth;
    pointer.y = 1 - clientY / window.innerHeight;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (event) => {
    updatePointer(event.clientX, event.clientY);
  });

  resize();

  let start = performance.now();

  function render(now) {
    const time = (now - start) * 0.001;

    gl.uniform2f(uniformLocations.resolution, canvas.width, canvas.height);
    gl.uniform2f(uniformLocations.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniformLocations.time, time);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}
