import { NextResponse } from 'next/server';

export const maxDuration = 60; // Allow enough time for DALL-E

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    console.log("=== AI IMAGE GENERATION REQUEST ===");
    console.log("Prompt:", prompt);
    console.log("Model:", "gpt-image-1");

    if (!prompt) {
      return NextResponse.json({ error: "No prompt provided" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    console.log("OPENAI_API_KEY present:", !!apiKey);
    
    if (!apiKey) {
      return NextResponse.json({ 
        error: "Missing OPENAI_API_KEY. Add API key to generate worlds."
      }, { status: 400 });
    }

    const aiRes = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt: prompt,
        n: 1,
        size: "1024x1024"
      })
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      console.error("=== OPENAI API ERROR ===");
      console.error("Status:", aiRes.status);
      console.error("Response Body:", errText);
      
      let parsedErr;
      try {
         parsedErr = JSON.parse(errText);
      } catch(e) {
         parsedErr = { error: { message: errText } };
      }

      const aiMsg = parsedErr?.error?.message || errText;
      const code = parsedErr?.error?.code || "unknown_code";

      let userFacingError = `OpenAI Error (${aiRes.status}): ${aiMsg}`;

      if (aiRes.status === 401) {
         userFacingError = "Authentication failed. Please check if your API key is valid.";
      } else if (aiRes.status === 429) {
         if (code === 'insufficient_quota') {
            userFacingError = "Quota exceeded. Please check your billing details.";
         } else {
            userFacingError = "Rate limit exceeded. Please try again in a few moments.";
         }
      } else if (aiRes.status === 400) {
         if (code === 'model_not_found') {
            userFacingError = `Invalid model. The model 'gpt-image-1' does not exist or is not available to you.`;
         } else {
            userFacingError = `Bad request: ${aiMsg}`;
         }
      }

      return NextResponse.json({ error: userFacingError }, { status: 500 });
    }

    const data = await aiRes.json();
    
    let finalImageUrl = "";
    
    if (data?.data?.[0]?.b64_json) {
       console.log("Response format: base64");
       finalImageUrl = `data:image/png;base64,${data.data[0].b64_json}`;
    } else if (data?.data?.[0]?.url) {
       console.log("Response format: URL");
       finalImageUrl = data.data[0].url;
    } else {
       console.error("Unexpected response shape:", data);
       throw new Error("Unexpected response shape from OpenAI");
    }

    return NextResponse.json({ 
      imageUrl: finalImageUrl, 
      finalPrompt: data?.data?.[0]?.revised_prompt || prompt,
      concept: prompt 
    });
  } catch (err: any) {
    console.error("Art generation error:", err);
    return NextResponse.json({ error: `Internal server error: ${err.message || 'Unknown error'}` }, { status: 500 });
  }
}
