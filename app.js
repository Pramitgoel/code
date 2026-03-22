const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
        foodName: { type: "string" },
        summary: { type: "string" },
        servingAssumption: { type: "string" },
        calories: { type: "number" },
        confidence: { type: "string", enum: ["High", "Medium", "Low"] },
        macros: {
            type: "object",
            additionalProperties: false,
            properties: {
                protein_g: { type: "number" },
                carbs_g: { type: "number" },
                fat_g: { type: "number" },
                fiber_g: { type: "number" },
                sugar_g: { type: "number" }
            },
            required: ["protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g"]
        },
        notes: {
            type: "array",
            items: { type: "string" }
        }
    },
    required: ["foodName", "summary", "servingAssumption", "calories", "confidence", "macros", "notes"]
};

const form = document.getElementById("meal-form");
const imageInput = document.getElementById("meal-image");
const textInput = document.getElementById("meal-text");
const submitButton = document.getElementById("submit-button");
const statusCard = document.getElementById("status");
const resultCard = document.getElementById("result");

const previewImage = document.getElementById("preview-image");
const previewEmpty = document.getElementById("preview-empty");
const fileName = document.getElementById("file-name");

const mealName = document.getElementById("meal-name");
const mealSummary = document.getElementById("meal-summary");
const confidence = document.getElementById("confidence");
const calories = document.getElementById("calories");
const protein = document.getElementById("protein");
const carbs = document.getElementById("carbs");
const fat = document.getElementById("fat");
const fiber = document.getElementById("fiber");
const sugar = document.getElementById("sugar");
const serving = document.getElementById("serving");
const notes = document.getElementById("notes");

imageInput.addEventListener("change", async () => {
    const [file] = imageInput.files;
    if (!file) {
        clearPreview();
        return;
    }

    fileName.textContent = file.name;
    previewImage.src = await fileToDataUrl(file);
    previewImage.hidden = false;
    previewEmpty.hidden = true;
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const [file] = imageInput.files;
    const description = textInput.value.trim();

    if (!file || !description) {
        setStatus("Upload one image and describe the food in one sentence.");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Estimating...";
    resultCard.hidden = true;
    setStatus("Estimating calories and macros from your meal through the server.");

    try {
        const imageDataUrl = previewImage.src || await fileToDataUrl(file);
        const result = await estimateNutrition(imageDataUrl, description);
        renderResult(result);
        setStatus("Estimate ready. Treat it as a best-effort nutrition approximation.");
    } catch (error) {
        setStatus(error.message || "The meal estimate failed.");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Estimate nutrition";
    }
});

async function estimateNutrition(imageDataUrl, description) {
    const response = await fetch("/api/analyze-meal", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            imageDataUrl,
            description,
            schema
        })
    });

    const payload = await response.json();

    if (!response.ok) {
        throw new Error(payload?.error || "Meal analysis request failed.");
    }

    if (!payload.result) {
        throw new Error("The server returned an empty analysis.");
    }

    return payload.result;
}

function renderResult(data) {
    mealName.textContent = data.foodName;
    mealSummary.textContent = data.summary;
    confidence.textContent = data.confidence;
    calories.textContent = formatValue(data.calories);
    protein.textContent = `${formatValue(data.macros.protein_g)}g`;
    carbs.textContent = `${formatValue(data.macros.carbs_g)}g`;
    fat.textContent = `${formatValue(data.macros.fat_g)}g`;
    fiber.textContent = `${formatValue(data.macros.fiber_g)}g`;
    sugar.textContent = `${formatValue(data.macros.sugar_g)}g`;
    serving.textContent = data.servingAssumption;

    notes.innerHTML = "";
    for (const note of data.notes) {
        const li = document.createElement("li");
        li.textContent = note;
        notes.appendChild(li);
    }

    resultCard.hidden = false;
}

function formatValue(value) {
    return Number(value).toFixed(Number(value) % 1 === 0 ? 0 : 1);
}

function setStatus(message) {
    statusCard.textContent = message;
}

function clearPreview() {
    previewImage.hidden = true;
    previewImage.removeAttribute("src");
    previewEmpty.hidden = false;
    fileName.textContent = "No image selected";
}

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the image file."));
        reader.readAsDataURL(file);
    });
}
