
const express = require("express");
const path = require("path");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Check API key
if (!API_KEY) {
    console.error("GEMINI_API_KEY is missing from your .env file");
}

// Parse Gemini's response safely
async function parseResponse(response) {
    const responseText = await response.text();

    try {
        return JSON.parse(responseText);
    } catch {
        console.error("Invalid Gemini response:", responseText);

        throw new Error("Gemini returned an invalid response.");
    }
}

// -------------------- TEXT CHAT --------------------

app.post("/api/chat", async (req, res) => {
    try {
        if (!API_KEY) {
            return res.status(500).json({
                error: "Gemini API key is not configured."
            });
        }

        const { message, history = [] } = req.body;

        if (!message || typeof message !== "string") {
            return res.status(400).json({
                error: "Message is required."
            });
        }

        if (!Array.isArray(history)) {
            return res.status(400).json({
                error: "Invalid conversation history."
            });
        }

        const contents = [
            ...history,
            {
                role: "user",
                parts: [{ text: message }]
            }
        ];

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": API_KEY
                },
                body: JSON.stringify({
                    contents
                })
            }
        );

        const data = await parseResponse(response);

        if (!response.ok) {
            console.error("Chat API error:", data);

            return res.status(response.status).json({
                error: data.error?.message || "Gemini chat request failed."
            });
        }

        const reply = data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            || "No response generated.";

        return res.json({ reply });

    } catch (error) {
        console.error("Chat server error:", error);

        return res.status(500).json({
            error: error.message || "Something went wrong with the chat."
        });
    }
});

// -------------------- IMAGE GENERATION --------------------

app.post("/api/image", async (req, res) => {
    try {
        if (!API_KEY) {
            return res.status(500).json({
                error: "Gemini API key is not configured."
            });
        }

        const { prompt } = req.body;

        if (!prompt || typeof prompt !== "string") {
            return res.status(400).json({
                error: "Image prompt is required."
            });
        }

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": API_KEY
                },
                body: JSON.stringify({
                    model: "gemini-3.1-flash-image",
                    input: [
                        {
                            type: "text",
                            text: `Generate an image based on this prompt: ${prompt}`
                        }
                    ]
                })
            }
        );

        const data = await parseResponse(response);

        if (!response.ok) {
            console.error("Image API error:", data);

            return res.status(response.status).json({
                error: data.error?.message || "Image generation failed."
            });
        }

        // Find the generated image
        const image =
            data.output_image ||
            data.steps
                ?.flatMap(step => step.content || [])
                .find(item => item.type === "image");

        if (!image || typeof image.data !== "string") {
            console.error(
                "No image found in Gemini response:",
                JSON.stringify(data, null, 2)
            );

            return res.status(500).json({
                error: "Gemini did not return image data."
            });
        }

        // Validate and normalize image data
        const imageData = image.data
            .replace(/^data:image\/[^;]+;base64,/i, "")
            .replace(/\s/g, "");

        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageData)) {
            console.error("Gemini returned an invalid Base64 image.");

            return res.status(500).json({
                error: "Gemini returned an invalid image format."
            });
        }

        const allowedTypes = [
            "image/png",
            "image/jpeg",
            "image/webp"
        ];

        const mimeType = allowedTypes.includes(image.mime_type)
            ? image.mime_type
            : "image/png";

        return res.json({
            image: imageData,
            mimeType
        });

    } catch (error) {
        console.error("Image server error:", error);

        return res.status(500).json({
            error: error.message || "Something went wrong while generating the image."
        });
    }
});

// -------------------- START SERVER --------------------

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
