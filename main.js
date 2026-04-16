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

const canvas = document.getElementById("shader-canvas");
const gl = canvas.getContext("webgl", {
  antialias: true,
  alpha: false,
  premultipliedAlpha: false,
});

if (!gl) {
  document.body.style.background =
    "radial-gradient(circle at 50% 20%, #ffffff 0%, #dce5ff 28%, #c9d3ff 62%, #bcc8ff 100%)";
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
    uniform vec2 u_clickA;
    uniform vec2 u_clickB;
    uniform float u_time;
    uniform float u_clickMixA;
    uniform float u_clickMixB;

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
      vec3 a = vec3(0.87, 0.91, 1.0);
      vec3 b = vec3(0.10, 0.10, 0.14);
      vec3 c = vec3(0.40, 0.24, 0.34);
      vec3 d = vec3(0.74, 0.18, 0.88);
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec2 uv = v_uv;
      vec2 st = (gl_FragCoord.xy * 2.0 - u_resolution.xy) / min(u_resolution.x, u_resolution.y);
      vec2 pointer = (u_pointer * 2.0 - 1.0) * vec2(u_resolution.x / min(u_resolution.x, u_resolution.y), 1.0);
      vec2 clickA = (u_clickA * 2.0 - 1.0) * vec2(u_resolution.x / min(u_resolution.x, u_resolution.y), 1.0);
      vec2 clickB = (u_clickB * 2.0 - 1.0) * vec2(u_resolution.x / min(u_resolution.x, u_resolution.y), 1.0);

      vec2 flow = st;
      flow += 0.18 * vec2(
        sin(u_time * 0.38 + st.y * 2.4),
        cos(u_time * 0.31 + st.x * 2.1)
      );

      vec2 pointerDelta = st - pointer;
      float pointerField = exp(-3.8 * dot(pointerDelta, pointerDelta));
      flow += pointerField * normalize(pointerDelta + vec2(0.001)) * -0.16;

      vec2 clickDeltaA = st - clickA;
      vec2 clickDeltaB = st - clickB;
      float burstA = exp(-6.0 * dot(clickDeltaA, clickDeltaA)) * u_clickMixA;
      float burstB = exp(-6.0 * dot(clickDeltaB, clickDeltaB)) * u_clickMixB;

      flow += rotate2d(1.1) * clickDeltaA * burstA * 0.55;
      flow += rotate2d(-1.1) * clickDeltaB * burstB * 0.55;

      float n1 = fbm(flow * 1.8 + vec2(0.0, u_time * 0.08));
      float n2 = fbm(flow * 2.9 - vec2(u_time * 0.05, 0.0));
      float n3 = fbm(flow * 4.0 + vec2(4.0, -2.0) + n1 * 0.9);

      float mixValue = n1 * 0.58 + n2 * 0.27 + n3 * 0.15;
      vec3 color = palette(mixValue + length(st) * 0.05 - u_time * 0.01);

      float glow = pointerField * 0.5 + burstA * 0.95 + burstB * 0.95;
      color += vec3(0.22, 0.20, 0.25) * glow;

      color = mix(color, vec3(0.98, 0.985, 1.0), 0.22);
      float vignette = smoothstep(1.85, 0.24, length(st));
      color *= vignette;
      color += vec3(0.10, 0.11, 0.15);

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
    clickA: gl.getUniformLocation(program, "u_clickA"),
    clickB: gl.getUniformLocation(program, "u_clickB"),
    time: gl.getUniformLocation(program, "u_time"),
    clickMixA: gl.getUniformLocation(program, "u_clickMixA"),
    clickMixB: gl.getUniformLocation(program, "u_clickMixB"),
  };

  const pointer = { x: 0.5, y: 0.5 };
  const clickA = { x: 0.3, y: 0.4, strength: 0.0 };
  const clickB = { x: 0.7, y: 0.6, strength: 0.0 };
  let clickToggle = false;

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

  window.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".refresh-btn")) return;
    updatePointer(event.clientX, event.clientY);
    const target = clickToggle ? clickA : clickB;
    target.x = pointer.x;
    target.y = pointer.y;
    target.strength = 1.0;
    clickToggle = !clickToggle;
  });

  resize();

  let start = performance.now();

  function render(now) {
    const time = (now - start) * 0.001;

    clickA.strength *= 0.982;
    clickB.strength *= 0.982;

    gl.uniform2f(uniformLocations.resolution, canvas.width, canvas.height);
    gl.uniform2f(uniformLocations.pointer, pointer.x, pointer.y);
    gl.uniform2f(uniformLocations.clickA, clickA.x, clickA.y);
    gl.uniform2f(uniformLocations.clickB, clickB.x, clickB.y);
    gl.uniform1f(uniformLocations.time, time);
    gl.uniform1f(uniformLocations.clickMixA, clickA.strength);
    gl.uniform1f(uniformLocations.clickMixB, clickB.strength);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}
