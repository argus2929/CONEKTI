/**
 * Remueve el fondo del logo CONEKTI.jpg con mejor deteccion de bordes
 */
const sharp = require("sharp");
const path = require("path");

const INPUT = path.join(__dirname, "CONEKTI.jpg");
const OUTPUT = path.join(__dirname, "CONEKTI_logo.png");

async function removeBackground() {
  const image = sharp(INPUT);
  const metadata = await image.metadata();
  console.log(`Dimensiones: ${metadata.width}x${metadata.height}`);

  const { data, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8ClampedArray(data);
  const width = info.width;
  const height = info.height;

  // Detectar el color de fondo desde las esquinas
  const corners = [
    [0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
    [Math.floor(width / 2), 0], [Math.floor(width / 2), height - 1],
  ];

  let avgR = 0, avgG = 0, avgB = 0;
  for (const [x, y] of corners) {
    const idx = (y * width + x) * 4;
    avgR += pixels[idx];
    avgG += pixels[idx + 1];
    avgB += pixels[idx + 2];
  }
  avgR = Math.round(avgR / corners.length);
  avgG = Math.round(avgG / corners.length);
  avgB = Math.round(avgB / corners.length);
  console.log(`Color de fondo detectado: RGB(${avgR}, ${avgG}, ${avgB})`);

  // Para cada pixel, calcular distancia al color de fondo
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    // Distancia euclidiana al color de fondo
    const dist = Math.sqrt(
      (r - avgR) ** 2 + (g - avgG) ** 2 + (b - avgB) ** 2
    );

    if (dist < 15) {
      // Muy cerca del fondo: totalmente transparente
      pixels[i + 3] = 0;
    } else if (dist < 40) {
      // Zona de transicion (bordes): alpha proporcional a la distancia
      const alpha = Math.round(((dist - 15) / 25) * 255);
      pixels[i + 3] = alpha;
    }
    // Si dist >= 40, mantener alpha original (contenido del logo)
  }

  await sharp(pixels, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png({ compressionLevel: 9 })
    .toFile(OUTPUT);

  console.log(`Logo sin fondo guardado: ${OUTPUT}`);
}

removeBackground().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
