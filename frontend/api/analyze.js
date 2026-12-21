/**
 * Vercel serverless function: analyze a review via Gemini.
 * Holds the API key server-side so it never reaches the browser.
 *
 * Env var: GEMINI_API_KEY (set in Vercel dashboard or frontend/.env locally)
 * Endpoint: POST /api/analyze  { "text": "..." }
 * Returns:  { "aspects": [{ "aspect", "sentiment", "confidence" }], "engine": "gemini" }
 */

const ASPECTS = [
  "Condition", "Battery", "Performance", "Display", "Camera",
  "Accessories", "Packaging", "Delivery", "Seller Service",
  "Return/Refund", "Price/Value", "Repair/Refurbishment", "Trust/Authenticity",
];

// Tried in order; the first one that returns 200 wins. This keeps the
// endpoint working through model deprecations and demand spikes (503s).
const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

const PROMPT = `You are an aspect-based sentiment analyzer for refurbished electronics reviews.

Given the review text below, identify which of these 13 aspects are mentioned and classify the sentiment toward each mentioned aspect:
${ASPECTS.join(", ")}

Rules:
- Only include aspects that are clearly mentioned or strongly implied.
- Sentiment must be one of: "Positive", "Neutral", "Negative".
- Confidence is 0.0 to 1.0.
- If no aspect is mentioned, return an empty array.
- Respond with ONLY valid JSON, no markdown, no explanation.

Format:
{"aspects":[{"aspect":"...","sentiment":"...","confidence":0.0}]}

Review:
`;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { text } = req.body || {};
  if (!text || typeof text !== "string" || text.trim().length === 0) {
    return res.status(400).json({ error: "Missing or empty 'text' field" });
  }
  if (text.length > 5000) {
    return res.status(400).json({ error: "Text too long (max 5000 chars)" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY not configured" });
  }

  try {
    let data = null;
    let lastError = "no model responded";

    for (const model of MODELS) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: PROMPT + text }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1024,
          },
        }),
      });
      if (response.ok) {
        data = await response.json();
        break;
      }
      lastError = `${model}: ${response.status} ${await response.text()}`;
    }

    if (!data) {
      console.error("Gemini API error:", lastError);
      return res.status(502).json({ error: "Gemini API request failed" });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    // Strip markdown code fences if the model wraps its JSON anyway.
    const cleaned = rawText
      .replace(/```json?\n?/g, "")
      .replace(/```/g, "")
      .trim();
    const parsed = JSON.parse(cleaned);

    // Validate and sanitize — never pass model output through unfiltered.
    const aspects = (parsed.aspects || [])
      .filter(
        (a) =>
          ASPECTS.includes(a.aspect) &&
          ["Positive", "Neutral", "Negative"].includes(a.sentiment)
      )
      .map((a) => ({
        aspect: a.aspect,
        sentiment: a.sentiment,
        confidence: Math.min(Math.max(Number(a.confidence) || 0.5, 0), 1),
      }));

    return res.status(200).json({ aspects, engine: "gemini" });
  } catch (err) {
    console.error("Analyze error:", err);
    return res.status(500).json({ error: "Analysis failed" });
  }
}