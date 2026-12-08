
const chatBox = document.getElementById("chatBox");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");

let history = [];

function addMessage(text, sender) {
    const message = document.createElement("div");
    message.className = `message ${sender}`;
    message.textContent = text;

    chatBox.appendChild(message);
    chatBox.scrollTop = chatBox.scrollHeight;

    return message;
}

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = messageInput.value.trim();

    if (!message) return;

    // Display user message
    addMessage(message, "user");

    messageInput.value = "";
    sendBtn.disabled = true;

    const loading = addMessage("Gemini is thinking...", "bot");
    loading.classList.add("loading");

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message,
                history
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Request failed");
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

    } catch (error) {
        loading.textContent = "Error: " + error.message;
        console.error(error);
    }

    sendBtn.disabled = false;
    messageInput.focus();
});

// Start a fresh conversation
clearBtn.addEventListener("click", () => {
    history = [];

    chatBox.innerHTML = `
        <div class="welcome">
            <h1>How can I help you today?</h1>
            <p>Ask me anything. Let's explore ideas together.</p>
        </div>
    `;
});
