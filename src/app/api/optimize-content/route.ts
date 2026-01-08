import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { content, analysis, model } = await request.json();

    if (!content || !analysis) {
      return NextResponse.json(
        { error: "Content and analysis are required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GATEWAYZ_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "API key not configured" },
        { status: 500 }
      );
    }

    const selectedModel = model || "meta-llama/llama-3.3-70b-instruct";

    const optimizationPrompt = `You are an expert SEO content writer. Rewrite the following content to optimize it for SEO based on the analysis provided.

Original Content:
${content}

SEO Analysis:
- Target Keywords: ${analysis.keywords.join(", ")}
- Suggested Title: ${analysis.suggestedTitle}
- Meta Description: ${analysis.metaDescription}
- Heading Issues: ${JSON.stringify(analysis.headingStructure)}
- Content Issues: ${analysis.contentIssues.join(", ")}

Instructions:
1. Rewrite the content to incorporate the target keywords naturally
2. Use the suggested title or improve upon it
3. Restructure with proper headings (H1, H2, H3) as suggested
4. Address all content issues identified
5. Maintain the original message but optimize for SEO
6. Ensure readability and natural flow
7. Keep the content engaging and valuable to readers

Provide your response in the following JSON structure (return ONLY valid JSON, no markdown or explanations):
{
  "optimizedText": "The complete rewritten content with proper headings and SEO optimization",
  "changes": ["Change 1: Description", "Change 2: Description", ...]
}

The changes array should list 5-8 specific improvements you made.`;

    const response = await fetch("https://api.gatewayz.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: [
          {
            role: "user",
            content: optimizationPrompt,
          },
        ],
        max_tokens: 3000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("API Error:", errorData);
      return NextResponse.json(
        { error: "Failed to optimize content" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const optimizationText = data.choices[0].message.content;

    // Parse the JSON from the response
    let optimizedContent;
    try {
      // Remove markdown code blocks if present
      const cleanedText = optimizationText.replace(/```json\n?|\n?```/g, "").trim();
      optimizedContent = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("Failed to parse optimization:", optimizationText);
      return NextResponse.json(
        { error: "Failed to parse optimization results" },
        { status: 500 }
      );
    }

    return NextResponse.json({ optimizedContent });
  } catch (error) {
    console.error("Error in optimize-content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
