import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
async function main() {
  try {
    const response = await ai.models.list();
    for await (const m of response) {
      console.log(m.name);
    }
  } catch (e) {
    console.error("Error listing models:", e);
  }
}
main();
