import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini SDK. Requires process.env.GEMINI_API_KEY
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "dummy_key");

export async function POST(req: Request) {
  try {
    const { prompt, subject } = await req.json();

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { text: "Configura tu GEMINI_API_KEY en las variables de entorno para usar la IA." },
        { status: 200 }
      );
    }

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
    
    const systemPrompt = `Eres un experto tutor en Construcción Civil del instituto INACAP en Chile.
Estás ayudando a un alumno con la asignatura: ${subject}.
Responde de manera precisa, técnica y referenciando normativas chilenas cuando aplique (NCh, OGUC, RIDDA, RIC, etc).`;

    const fullPrompt = `${systemPrompt}\n\nAlumno: ${prompt}`;
    
    const result = await model.generateContent(fullPrompt);
    const text = result.response.text();

    return NextResponse.json({ text });
  } catch (error) {
    console.error("Gemini Error:", error);
    return NextResponse.json({ error: "Failed to fetch response from AI" }, { status: 500 });
  }
}
