const canvasEl = document.querySelector("#fire-overlay");
const devicePixelRatio = Math.min(window.devicePixelRatio, 2);

let startTime; 
let animationProgress = 0.3;

let uniforms;
let textTexture;

const textCanvas = document.createElement("canvas");
const textCtx = textCanvas.getContext("2d");

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function createTextTexture(gl) {
  textCanvas.width = 2048;
  textCanvas.height = 1024;

  textCtx.fillStyle = "white";
  textCtx.fillRect(0, 0, textCanvas.width, textCanvas.height);

  try {
    const img = await loadImage('sobre.png');
    const canvasAspect = textCanvas.width / textCanvas.height;
    const imgAspect = img.width / img.height;
    let drawWidth, drawHeight, offsetX, offsetY;

    if (imgAspect > canvasAspect) {
        drawWidth = textCanvas.width;
        drawHeight = drawWidth / imgAspect;
    } else {
        drawHeight = textCanvas.height;
        drawWidth = drawHeight * imgAspect;
    }
    
    offsetX = (textCanvas.width - drawWidth) / 2;
    offsetY = (textCanvas.height - drawHeight) / 2;
    
    textCtx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

  } catch (error) {
    console.error("Error al cargar la imagen 'sobre.png':", error);
    textCtx.fillStyle = "black";
    textCtx.font = "bold 100px Arial";
    textCtx.textAlign = "center";
    textCtx.textBaseline = "middle";
    textCtx.fillText("Error: No se encontró sobre.png", textCanvas.width / 2, textCanvas.height / 2);
  }

  textTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, textTexture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    textCanvas
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  gl.clearColor(1.0, 1.0, 1.0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

async function initShader() {
  const vsSource = document.getElementById("vertShader").innerHTML;
  const fsSource = document.getElementById("fragShader").innerHTML;

  const gl =
    canvasEl.getContext("webgl") || canvasEl.getContext("experimental-webgl");

  if (!gl) {
    alert("WebGL is not supported by your browser.");
    return null;
  }

  function createShader(gl, sourceCode, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, sourceCode);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(
        "An error occurred compiling the shaders: " +
          gl.getShaderInfoLog(shader)
      );
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vertexShader = createShader(gl, vsSource, gl.VERTEX_SHADER);
  const fragmentShader = createShader(gl, fsSource, gl.FRAGMENT_SHADER);

  function createShaderProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(
        "Unable to initialize the shader program: " +
          gl.getProgramInfoLog(program)
      );
      return null;
    }
    return program;
  }

  const shaderProgram = createShaderProgram(gl, vertexShader, fragmentShader);
  uniforms = getUniforms(shaderProgram);

  function getUniforms(program) {
    const uniforms = {};
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
      const uniformName = gl.getActiveUniform(program, i).name;
      uniforms[uniformName] = gl.getUniformLocation(program, uniformName);
    }
    return uniforms;
  }

  const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.useProgram(shaderProgram);
  const positionLocation = gl.getAttribLocation(shaderProgram, "a_position");
  gl.enableVertexAttribArray(positionLocation);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

  await createTextTexture(gl);
  return gl;
}

function render(gl) {
  const currentTime = performance.now();
  const elapsed = (currentTime - startTime) / 8000;

  if (elapsed <= 1.2) { 
    animationProgress = 0.3 + 0.7 * easeInOut(elapsed);
  } else {
    canvasEl.style.opacity = 0;
    return;
  }

  gl.uniform1f(uniforms.u_time, currentTime);
  gl.uniform1f(uniforms.u_progress, animationProgress);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textTexture);
  gl.uniform1i(uniforms.u_text, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  requestAnimationFrame(() => render(gl));
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

async function main() {
    const gl = await initShader();
    if (!gl) return;
    
    function resizeCanvas() {
        canvasEl.width = window.innerWidth * devicePixelRatio;
        canvasEl.height = window.innerHeight * devicePixelRatio;
        canvasEl.style.transition = 'opacity 0.5s';
        gl.viewport(0, 0, canvasEl.width, canvasEl.height);
        gl.uniform2f(uniforms.u_resolution, canvasEl.width, canvasEl.height);
    }
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    
    startTime = performance.now();
    render(gl);

    const heartsCanvas = document.getElementById('hearts-canvas');
    const heartsCtx = heartsCanvas.getContext('2d');
    let hearts = [];
    const heartCount = 30; 
    let heartImage;

    function resizeHeartsCanvas() {
        heartsCanvas.width = window.innerWidth;
        heartsCanvas.height = window.innerHeight;
    }

    function createHearts() {
        hearts = []; 
        for (let i = 0; i < heartCount; i++) {
            hearts.push({
                x: Math.random() * heartsCanvas.width,
                y: Math.random() * heartsCanvas.height - heartsCanvas.height, 
                size: Math.random() * 20 + 15, 
                speed: Math.random() * 2 + 1, 
                sway: Math.random() * 2 - 1 
            });
        }
    }

    function animateHearts() {
        heartsCtx.clearRect(0, 0, heartsCanvas.width, heartsCanvas.height);
        
        hearts.forEach(heart => {
            heart.y += heart.speed;
            heart.x += Math.sin(performance.now() * 0.001 * heart.sway);
            
            if (heart.y > heartsCanvas.height) {
                heart.x = Math.random() * heartsCanvas.width;
                heart.y = -heart.size;
            }
            
            heartsCtx.drawImage(heartImage, heart.x, heart.y, heart.size, heart.size);
        });
        
        requestAnimationFrame(animateHearts);
    }
    
    try {
        heartImage = await loadImage('heart.png');
        window.addEventListener('resize', () => {
            resizeHeartsCanvas();
        });
        resizeHeartsCanvas();
        
        setTimeout(() => {
            createHearts(); 
            animateHearts(); 
        }, 3800); 

    } catch (error) {
        console.error("No se pudo cargar 'heart.png'. Asegúrate de que el archivo exista.", error);
    }
}

main();