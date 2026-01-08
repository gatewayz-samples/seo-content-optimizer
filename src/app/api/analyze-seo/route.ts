import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { content, model } = await request.json();

    if (!content || content.trim() === "") {
      return NextResponse.json(
        { error: "Content is required" },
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

    const analysisPrompt = `You are an expert SEO analyst. Analyze the following content and provide a detailed SEO analysis in JSON format.

Content:
${content}

Provide your analysis in the following JSON structure (return ONLY valid JSON, no markdown or explanations):
{
  "keywords": ["keyword1", "keyword2", "keyword3", ...],
  "suggestedTitle": "An SEO-optimized title for better click-through rates",
  "metaDescription": "A compelling meta description (150-160 characters)",
  "headingStructure": {
    "missing": ["Elements missing from the content structure"],
    "suggestions": ["Specific heading suggestions to add"]
  },
  "contentIssues": ["Issue 1", "Issue 2", ...],
  "seoScore": 75
}

Focus on:
1. Extract 8-12 relevant keywords including long-tail keywords
2. Suggest a compelling title optimized for SEO (50-60 characters)
3. Write a meta description that entices clicks
4. Analyze heading structure (H1, H2, H3 usage)
5. Identify content issues (readability, keyword density, content length, internal linking opportunities)
6. Provide an overall SEO score out of 100`;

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
            content: analysisPrompt,
          },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("API Error:", errorData);
      return NextResponse.json(
        { error: "Failed to analyze content" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const analysisText = data.choices[0].message.content;

    // Parse the JSON from the response
    let analysis;
    try {
      // Remove markdown code blocks if present
      const cleanedText = analysisText.replace(/```json\n?|\n?```/g, "").trim();
      analysis = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("Failed to parse analysis:", analysisText);
      return NextResponse.json(
        { error: "Failed to parse analysis results" },
        { status: 500 }
      );
    }

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("Error in analyze-seo:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
