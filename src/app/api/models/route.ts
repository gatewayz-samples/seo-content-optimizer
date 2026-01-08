import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const apiKey = process.env.GATEWAYZ_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "API key not configured" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = searchParams.get("limit") || "1000";
    const gateway = searchParams.get("gateway") || "openrouter";
    const provider = searchParams.get("provider");
    const offset = searchParams.get("offset") || "0";
    const includeHuggingface = searchParams.get("include_huggingface") || "false";

    // Build query parameters
    let queryParams = `limit=${limit}&offset=${offset}&gateway=${gateway}&include_huggingface=${includeHuggingface}`;
    if (provider) {
      queryParams += `&provider=${provider}`;
    }

    const response = await fetch(
      `https://api.gatewayz.ai/v1/models?${queryParams}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.text();
      console.error("API Error:", errorData);
      return NextResponse.json(
        { error: "Failed to fetch models" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in models route:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
