
const chatBox = document.getElementById("chatBox");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");

let history = [];
let imageUrls = [];

// -------------------- ADD TEXT MESSAGE --------------------

function addMessage(text, sender) {
    const message = document.createElement("div");

    message.className = `message ${sender}`;
    message.textContent = text;

    chatBox.appendChild(message);
    chatBox.scrollTop = chatBox.scrollHeight;

    return message;
}

// -------------------- PARSE SERVER RESPONSE --------------------

async function getResponseData(response) {
    const text = await response.text();

    try {
        return JSON.parse(text);
    } catch {
        console.error("Invalid server response:", {
            status: response.status,
            contentType: response.headers.get("content-type"),
            body: text
        });

        throw new Error(
            `Invalid server response. HTTP status: ${response.status}`
        );
    }
}

// -------------------- IMAGE REQUEST DETECTION --------------------

function isImageRequest(message) {
    const prompt = message.trim();

    // Explicit /image command
    if (/^\/image\s+/i.test(prompt)) {
        return true;
    }

    // Examples: Generate an image, draw a picture, create a logo
    const pattern1 =
        /\b(generate|create|draw|make|paint|design|illustrate)\b.*\b(image|picture|photo|illustration|artwork|wallpaper|logo)\b/i;

    // Examples: Show me a picture of a cat
    const pattern2 =
        /\b(image|picture|photo|illustration|artwork|wallpaper|logo)\b.*\b(of|showing|with)\b/i;

    return pattern1.test(prompt) || pattern2.test(prompt);
}

// Remove /image command from the prompt
function getImagePrompt(message) {
    return message.replace(/^\/image\s*/i, "").trim();
}

// -------------------- DISPLAY GENERATED IMAGE --------------------

function addImage(imageData, mimeType, prompt) {
    if (!imageData || typeof imageData !== "string") {
        throw new Error("Invalid image data received.");
    }

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp"
    ];

    if (!allowedTypes.includes(mimeType)) {
        mimeType = "image/png";
    }

    // Convert Base64 into a Blob
    const binary = atob(imageData);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    const blob = new Blob([bytes], { type: mimeType });
    const imageUrl = URL.createObjectURL(blob);

    imageUrls.push(imageUrl);

    const container = document.createElement("div");
    container.className = "message bot";

    const image = document.createElement("img");

    image.src = imageUrl;
    image.alt = prompt;
    image.style.width = "100%";
    image.style.maxWidth = "500px";
    image.style.borderRadius = "12px";
    image.style.display = "block";

    image.onerror = () => {
        image.alt = "Unable to display generated image.";
        console.error("Browser could not display the generated image.");
    };

    container.appendChild(image);
    chatBox.appendChild(container);

    chatBox.scrollTop = chatBox.scrollHeight;
}

// -------------------- SEND MESSAGE --------------------

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = messageInput.value.trim();

    if (!message || sendBtn.disabled) {
        return;
    }

    addMessage(message, "user");

    messageInput.value = "";
    sendBtn.disabled = true;

    const loading = addMessage("Thinking...", "bot loading");

    try {
        let response;
        let data;

        if (isImageRequest(message)) {
            // ---------------- IMAGE REQUEST ----------------

            const prompt = getImagePrompt(message);

            if (!prompt) {
                throw new Error("Please provide an image prompt.");
            }

            loading.textContent = "Generating your image...";

            response = await fetch("/api/image", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ prompt })
            });

            data = await getResponseData(response);

            if (!response.ok) {
                throw new Error(data.error || "Image generation failed.");
            }

            loading.remove();

            addImage(
                data.image,
                data.mimeType,
                prompt
            );

        } else {
            // ---------------- NORMAL CHAT ----------------

            response = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message,
                    history
                })
            });

            data = await getResponseData(response);

            if (!response.ok) {
                throw new Error(data.error || "Chat request failed.");
            }

            loading.remove();

            addMessage(data.reply, "bot");

            // Save conversation history
            history.push({
                role: "user",
                parts: [{ text: message }]
            });

            history.push({
                role: "model",
                parts: [{ text: data.reply }]
            });
        }

    } catch (error) {
        console.error("Request error:", error);

        loading.textContent = "Error: " + error.message;

    } finally {
        sendBtn.disabled = false;
        messageInput.focus();
        chatBox.scrollTop = chatBox.scrollHeight;
    }
});

// -------------------- CLEAR CHAT --------------------

clearBtn.addEventListener("click", () => {
    history = [];

    // Release image memory
    imageUrls.forEach(url => URL.revokeObjectURL(url));
    imageUrls = [];

    chatBox.innerHTML = `
        <div class="welcome">
            <h1>How can I help you today?</h1>
            <p>Ask me anything. Let's explore ideas together.</p>
        </div>
    `;
});
