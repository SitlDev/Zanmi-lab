const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
async function run() {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash", tools: [{ googleSearch: {} }] });
  const result = await model.generateContent("What is the weather in London right now?");
  console.log(result.response.text());
}
run().catch(e => console.error(e.message));
