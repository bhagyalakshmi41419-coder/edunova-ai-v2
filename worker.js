
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== "/api/chat") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return Response.json(
        { error: "Method not allowed." },
        { status: 405 }
      );
    }

    if (!env.GEMINI_API_KEY) {
      return Response.json(
        { error: "AI service is not configured yet." },
        { status: 500 }
      );
    }

    try {
      const body = await request.json();
      const messages = body.messages;

      if (!Array.isArray(messages) || messages.length === 0) {
        return Response.json(
          { error: "Please enter a message." },
          { status: 400 }
        );
      }

      const contents = messages
        .slice(-12)
        .filter(m =>
          m &&
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string" &&
          m.content.trim()
        )
        .map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content.slice(0, 8000) }]
        }));

      if (!contents.length || contents[contents.length - 1].role !== "user") {
        return Response.json(
          { error: "Invalid conversation." },
          { status: 400 }
        );
      }

      const result = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are EduNova AI, a helpful and safe educational assistant. Explain clearly, support learning, and be respectful."
              }]
            },
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 2048
            }
          })
        }
      );

      const data = await result.json();

      if (!result.ok) {
        return Response.json(
          { error: "The AI provider could not complete the request." },
          { status: 502 }
        );
      }

      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!reply) {
        return Response.json(
          { error: "The AI returned an empty response." },
          { status: 502 }
        );
      }

      return Response.json({ reply });

    } catch (error) {
      return Response.json(
        { error: "Something went wrong while processing your message." },
        { status: 500 }
      );
    }
  }
};
