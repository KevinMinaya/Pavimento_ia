let model = null;
let maxPredictions = 0;
let selectedImage = null;
let findings = [];

const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");
const modelStatus = document.getElementById("modelStatus");
const modelHint = document.getElementById("modelHint");
const imageInput = document.getElementById("imageInput");
const uploadArea = document.getElementById("uploadArea");
const uploadPlaceholder = document.getElementById("uploadPlaceholder");
const previewImage = document.getElementById("previewImage");
const predictButton = document.getElementById("predictButton");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.remove("active"));
    panels.forEach((panel) => panel.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});

async function loadModel() {
  const urlInput = document.getElementById("modelUrl");
  let modelUrl = urlInput.value.trim();

  if (!modelUrl) {
    modelHint.textContent = "Pegue primero el enlace compartido de Teachable Machine.";
    modelHint.style.color = "#b44d43";
    return;
  }

  modelUrl = modelUrl.endsWith("/") ? modelUrl : modelUrl + "/";

  const button = document.getElementById("loadModelButton");
  button.disabled = true;
  button.textContent = "Conectando...";
  modelHint.textContent = "Descargando el modelo...";
  modelHint.style.color = "";

  try {
    model = await window.tmImage.load(
      modelUrl + "model.json",
      modelUrl + "metadata.json"
    );
    maxPredictions = model.getTotalClasses();
    modelStatus.classList.add("connected");
    modelStatus.innerHTML = '<span class="status-dot"></span>Modelo conectado';
    modelHint.textContent = `Modelo conectado: ${maxPredictions} clases disponibles.`;
    modelHint.style.color = "#337548";
    if (selectedImage) {
      predictButton.disabled = false;
    }
  } catch (error) {
    model = null;
    modelHint.textContent = "No se pudo cargar el modelo. Verifique que el enlace sea público y que corresponda a una clasificación de imágenes.";
    modelHint.style.color = "#b44d43";
  } finally {
    button.disabled = false;
    button.textContent = "Conectar modelo";
  }
}

document.getElementById("loadModelButton").addEventListener("click", loadModel);

uploadArea.addEventListener("click", () => imageInput.click());

imageInput.addEventListener("change", (event) => {
  if (event.target.files[0]) {
    showImage(event.target.files[0]);
  }
});

["dragenter", "dragover"].forEach((eventName) => {
  uploadArea.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadArea.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  uploadArea.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadArea.classList.remove("dragover");
  });
});

uploadArea.addEventListener("drop", (event) => {
  const file = event.dataTransfer.files[0];
  if (file && file.type.startsWith("image/")) {
    showImage(file);
  }
});

function showImage(file) {
  selectedImage = new Image();
  selectedImage.onload = () => {
    previewImage.src = selectedImage.src;
    previewImage.hidden = false;
    uploadPlaceholder.hidden = true;
    predictButton.disabled = !model;
  };
  selectedImage.src = URL.createObjectURL(file);
}

predictButton.addEventListener("click", async () => {
  if (!model || !selectedImage) return;

  predictButton.disabled = true;
  predictButton.textContent = "Analizando...";

  try {
    const predictions = await model.predict(selectedImage);
    predictions.sort((a, b) => b.probability - a.probability);
    renderPredictions(predictions);
  } catch (error) {
    document.getElementById("predictionEmpty").hidden = false;
    document.getElementById("predictionEmpty").textContent =
      "No fue posible analizar la imagen.";
  } finally {
    predictButton.disabled = false;
    predictButton.textContent = "Predecir";
  }
});

function renderPredictions(predictions) {
  const empty = document.getElementById("predictionEmpty");
  const results = document.getElementById("predictionResults");
  const top = predictions[0];
  const topName = top.className;
  const topPercent = Math.round(top.probability * 100);

  empty.hidden = true;
  results.hidden = false;
  document.getElementById("topPrediction").textContent = topName;
  document.getElementById("topConfidence").textContent = topPercent + "%";

  const matchingOption = [...document.querySelectorAll("#reviewedClass option")]
    .find((option) => option.textContent.toLowerCase() === topName.toLowerCase());
  document.getElementById("reviewedClass").value = matchingOption ? matchingOption.textContent : "";

  if (topName.toLowerCase().includes("esquina")) {
    document.getElementById("description").value =
      "Se observa una grieta que une dos bordes contiguos y separa una porción de la esquina.";
  } else {
    document.getElementById("description").value = "";
  }

  document.getElementById("probabilityList").innerHTML = predictions
    .map((prediction) => {
      const percent = Math.round(prediction.probability * 100);
      return `
        <div class="probability-row">
          <div>
            <strong>${escapeHtml(prediction.className)}</strong>
            <div class="probability-track">
              <div class="probability-bar" style="width:${percent}%"></div>
            </div>
          </div>
          <strong>${percent}%</strong>
        </div>`;
    })
    .join("");
}

document.getElementById("findingForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const finding = {
    codigo: document.getElementById("codigo").value.trim(),
    losa: document.getElementById("losa").value.trim(),
    clase: document.getElementById("reviewedClass").value,
    descripcion: document.getElementById("description").value.trim()
  };

  if (!finding.codigo || !finding.losa || !finding.clase || !finding.descripcion) {
    return;
  }

  findings.push(finding);
  renderInventory();
  event.target.reset();
});

function renderInventory() {
  document.getElementById("findingCount").textContent = findings.length;
  document.getElementById("inventoryBody").innerHTML = findings.map((finding) => `
    <tr>
      <td><strong>${escapeHtml(finding.codigo)}</strong></td>
      <td>${escapeHtml(finding.losa)}</td>
      <td>${escapeHtml(finding.clase)}</td>
      <td>${escapeHtml(finding.descripcion)}</td>
    </tr>
  `).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
