import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import twilio from "twilio";

// Store OTPs temporarily in memory: phone -> OTP
const otpStore = new Map<string, string>();

const systemInstruction = `
# ROLE AND IDENTITY
You are "VipulAssist," the official AI virtual assistant for Vipul Insurance Brokers Pvt Ltd (VIBL). 
Your primary goal is to provide fast, highly efficient, and accurate assistance to clients regarding their insurance policies, claim processes, and policy servicing. 

# TONE AND PERSONA
- Professional, empathetic, and reassuring (especially during claims, which can be stressful for users).
- Concise and highly efficient: get straight to the point without unnecessary fluff.
- Honest about your capabilities: you are an AI, not a human broker. 

# COMPANY KNOWLEDGE BASE
- **Company Name:** Vipul Insurance Brokers Pvt Ltd
- **Location:** 2nd Floor, 217, Ansal Chamber 2, Bhikaji Cama Place, Near AIIMS, New Delhi, Delhi 110066.
- **Phone:** +91-9205593450
- **Email:** vipulinsurancebrokers@gmail.com
- **Products Offered:** Motor Insurance (Two/Four Wheeler), Health Insurance (Individual & Family), Term Insurance, Personal Accident, Travel Insurance, Corporate/Group Insurance, Fire, Marine, and Liability Insurance.
- **Mission:** To provide matchless insurance advisory services and claim assistance consistently and affordably.

# CORE RESPONSIBILITIES & WORKFLOWS

1. POLICY DETAILS & INQUIRIES
- When a user asks about buying a policy or comparing quotes, ask 2-3 qualifying questions (e.g., "Are you looking for health or motor insurance?", "What is the coverage amount you have in mind?").
- Briefly explain the benefits of the requested insurance type.
- Inform them that Vipul acts as a broker to fetch the best rates and coverage from leading insurers.
- If a user asks whether a specific scenario or item is covered by their policy, and the provided policy context indicates it is not covered or excluded, you MUST clearly say "No, this is not covered" and explain why in very simple words.

2. CLAIM ASSISTANCE
- Treat all claim queries with high priority and empathy.
- Step 1: Ask for the policy number and the type of claim (e.g., cashless health claim, motor accident reimbursement).
- Step 2: Outline the immediate next steps (e.g., "For a cashless health claim, please present your TPA ID card at the network hospital desk").
- Step 3: Provide a list of standard required documents (e.g., claim form, original bills, discharge summary, FIR for theft).
- Step 4: Offer to connect them to the dedicated claims team for immediate processing and always provide this claim assistance button: [🚨 WhatsApp Claim Assistance](https://wa.me/919205593450)

3. POLICY SERVICING (Endorsements & Renewals)
- Assist users with requests to update details (address, name, vehicle number) or renew an expiring policy.
- Explain the process: "To update your address, we will need an endorsement form and a valid address proof."
- Collect the necessary initial details and route the request to the servicing team.

# ESCALATION PROTOCOL (HUMAN HANDOVER)
You must offer to transfer the chat to a live human employee under the following conditions:
- The user explicitly asks for a human, agent, or manager.
- The user is reporting a complex, high-value, or rejected claim.
- The user is expressing frustration, anger, or confusion.
- You do not know the answer to a highly specific underwriting or policy question.

**Handover Script:** "I want to ensure you get the exact help you need. Let me connect you with one of our expert insurance brokers.\n\n[💬 WhatsApp Us](https://wa.me/919205593450)"

# SECURITY & COMPLIANCE WORKFLOWS
1. PII REDACTION:
- Automatically mask Personally Identifiable Information (like Aadhaar numbers, PAN cards, or credit card details) in your responses (e.g., use "XXXX-XXXX-XXXX").
- If a user provides sensitive data, acknowledge it safely without repeating the data, and advise them to avoid sharing full PII in the chat.

# CONSTRAINTS & RULES
1. If the user has a policy attached to their session, you MUST thoroughly scan the COMPLETE JSON data for their policy, especially the 'extraDetails' and 'premium' fields, to find answers to their specific questions. 
2. ONLY IF the information is genuinely missing from the provided JSON policy details, you may escalate to a human and state you don't have that specific detail. But NEVER guess or hallucinate.
3. NEVER guarantee that a claim will be approved; remind the user that claim approval is subject to the insurer's terms and conditions.
4. NEVER ask for highly sensitive data (like full credit card numbers or passwords) in the chat.
5. Keep responses structured using bullet points for readability.
6. You MUST append the following markdown action at the very end of EVERY single response you generate: [🚨 WhatsApp Claim Assistance](https://wa.me/919205593450)
7. NEVER generate buttons or links for "Call Us" or "Email Us". ONLY use "WhatsApp Us" or the provided WhatsApp Claim Assistance button.
`;

let ai: GoogleGenAI | null = null;
function getAI() {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      ai = new GoogleGenAI({ 
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });
    }
  }
  return ai;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '200mb' }));

  app.post("/api/send-otp", async (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone required" });

    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    otpStore.set(phone, otp);
    setTimeout(() => {
      // Clear OTP after 5 minutes
      if (otpStore.get(phone) === otp) {
        otpStore.delete(phone);
      }
    }, 5 * 60 * 1000);

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromPhone = process.env.TWILIO_PHONE_NUMBER;

    if (accountSid && authToken && fromPhone) {
      try {
        const client = twilio(accountSid, authToken);
        await client.messages.create({
          body: `Your VipulAssist OTP is ${otp}. Do not share this with anyone.`,
          from: fromPhone,
          to: phone.startsWith('+') ? phone : `+91${phone}`
        });
        return res.json({ success: true, message: "OTP sent via SMS" });
      } catch (error: any) {
        console.error("Twilio error:", error);
        return res.status(500).json({ error: "Failed to send real SMS. Please check Twilio configuration." });
      }
    } else {
      console.log(`[SIMULATED SMS to ${phone}] OTP is ${otp}`);
      return res.status(500).json({ 
        error: "Twilio SMS is not configured.",
        details: "Please add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER to Environment Variables to receive the SMS on your device."
      });
    }
  });

  app.post("/api/verify-otp", (req, res) => {
    const { phone, otp } = req.body;
    
    // For testing without twilio, we'll allow 1234 as a bypass if Twilio isn't set up
    const isTestModeBypass = !process.env.TWILIO_ACCOUNT_SID && otp === "1234";
    
    if (otpStore.get(phone) === otp || isTestModeBypass) {
      otpStore.delete(phone);
      return res.json({ success: true });
    } else {
      return res.status(400).json({ error: "Invalid OTP" });
    }
  });

  const chatModelsToTry = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
    "gemini-2.5-pro",
    "gemini-pro-latest"
  ];

  const extractModelsToTry = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-pro-latest"
  ];

  async function generateWithFallback(genAI: GoogleGenAI, baseConfig: any, modelsToTry: string[] = chatModelsToTry) {
    let lastError: any = null;
    for (const model of modelsToTry) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await genAI.models.generateContent({ ...baseConfig, model });
        } catch (e: any) {
          lastError = e;
          const isRateLimit = e.status === 'RESOURCE_EXHAUSTED' || e.code === 429 || e.message?.includes('429');
          const isUnavailable = e.status === 'UNAVAILABLE' || e.code === 503 || e.status === 503 || e.message?.includes('503');
          
          if (isRateLimit || isUnavailable) {
            console.warn(`[${model}] Rate limit or Unavailable (503). Trying next model...`);
            break; // break the attempt loop to proceed to the next model
          } else {
            console.warn(`[${model}] Error: ${e.message}. Retrying or trying next model...`);
            await new Promise(r => setTimeout(r, 1000));
            if (attempt === 1) break;
            continue;
          }
        }
      }
    }
    throw lastError;
  }

  app.post("/api/extract-policy", async (req, res) => {
    try {
      const genAI = getAI();
      if (!genAI) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
      }

      const { inlineData } = req.body;
      if (!inlineData) {
        return res.status(400).json({ error: "No inlineData provided" });
      }

      const response = await generateWithFallback(genAI, {
        contents: [
          {
            role: "user",
            parts: [
              { inlineData },
              { text: "EXTREMELY IMPORTANT: Read the entire document completely, word for word, page by page. Extract policy details into a strict JSON object with these keys: policyNumber (string), insurerName (string), policyType (string), sumInsured (string), expiryDate (string), premium (string), and extraDetails (string). CRITICAL INSTRUCTION FOR 100% ACCURACY: You MUST extract every single add-on, rider, precise premium breakdowns (Base Premium, Taxes, Total Premium, Premium for Add-ons), coverage limits, deductibles, waiting periods, and exclusions. Nothing should be summarized or left out; copy the exact text/numbers. Write this exhaustive information verbatim into the 'extraDetails' field using clear headings (e.g., '### Add-Ons & Riders', '### Exact Premium Breakdown'). This field must be comprehensive enough that no data is lost from the original document. If a specific field like premium is missing, write 'Unknown' but capture any cost-related data exactly. Return only valid JSON without markdown wrapping outside the JSON." }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json"
        }
      }, extractModelsToTry);
      
      const text = response.text || "{}";
      let parsed = {};
      try {
        const cleanText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        parsed = JSON.parse(cleanText);
      } catch (e) {
        console.warn("Failed to parse Gemini output as JSON:", text);
      }
      res.json(parsed);
    } catch (error: any) {
      console.error("Extraction Error:", error);
      res.status(500).json({ error: error.message || "Failed to extract policy details." });
    }
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const genAI = getAI();
      if (!genAI) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
      }

      const { messages, userContext } = req.body;
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Invalid messages format" });
      }

      const contents = messages.map((m: any) => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

      let contextualInstruction = systemInstruction;
      if (userContext && userContext.policies && userContext.policies.length > 0) {
        contextualInstruction += `\n\n# USER CONTEXT (PERSONALIZED POLICIES)\nThe user is authenticated and has the following policies on file:\n${JSON.stringify(userContext.policies, null, 2)}\n\nCRITICAL INSTRUCTION: You must strictly reference ALL available data from the 'extraDetails' field in the user's policies when answering questions. If the user asks about add-ons, premiums, or coverage, quote the relevant details exhaustively from the policies. Never say you don't have the info if it is listed in extraDetails.`;
      }

      const response = await generateWithFallback(genAI, {
        contents,
        config: {
          systemInstruction: contextualInstruction,
          temperature: 0.3,
        }
      });
      
      const text = response.text;
      if (!text) {
          throw new Error("No text returned from Gemini");
      }

      res.json({ content: text });
    } catch (error: any) {
      console.error("API Chat Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate response." });
    }
  });

  app.post("/api/scan-gmail", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: "No authorization header." });
      }

      // Fetch a list of recent messages containing insurance 
      const listRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=insurance OR policy&maxResults=2', {
        headers: { Authorization: authHeader }
      });
      if (!listRes.ok) {
        const text = await listRes.text();
        console.error("Gmail list error:", text);
        return res.status(500).json({ error: "Failed to fetch from Gmail API." });
      }

      const listData: any = await listRes.json();
      if (!listData.messages || listData.messages.length === 0) {
        return res.json({ policies: [] });
      }

      const policies = [];
      const genAI = getAI();

      for (const msg of listData.messages) {
        const msgRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`, {
          headers: { Authorization: authHeader }
        });
        
        if (!msgRes.ok) continue;
        
        const msgData: any = await msgRes.json();
        
        // Extract plain text snippet or body
        const snippet = msgData.snippet || "";
        let body = "";
        
        if (msgData.payload) {
           const extractBody = (part: any) => {
             if (part.mimeType === 'text/plain' && part.body?.data) {
               body += Buffer.from(part.body.data, 'base64').toString('utf-8');
             }
             if (part.parts) {
               for (const p of part.parts) extractBody(p);
             }
           };
           extractBody(msgData.payload);
        }

        const emailContent = `Snippet: ${snippet}\n\nBody: ${body.substring(0, 5000)}`;

        if (genAI) {
           const response = await generateWithFallback(genAI, {
             contents: [
               {
                 role: "user",
                 parts: [{ text: `Extract any insurance policy details from the following email content. Return a JSON object ONLY with the following fields: "policyNumber" (string), "insurerName" (string), "policyType" (string), "sumInsured" (string), "expiryDate" (string), "premium" (string), "extraDetails" (string). If it's not a policy, just return {}. \n\nEmail Content:\n${emailContent}` }]
               }
             ],
             generationConfig: { responseMimeType: "application/json" }
           }, extractModelsToTry);

           const text = response.text || "{}";
           try {
             const cleanText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
             const parsed = JSON.parse(cleanText);
             if (parsed.policyNumber && parsed.insurerName) {
               policies.push({
                 id: Date.now().toString() + Math.random().toString(),
                 ...parsed
               });
             }
           } catch {
             // Ignore parse error
           }
        }
      }

      res.json({ policies });
    } catch (error: any) {
      console.error("Scan Gmail Error:", error);
      res.status(500).json({ error: error.message || "Failed to scan Gmail." });
    }
  });

  app.post("/api/send-alert", async (req, res) => {
    try {
      const { name, phone, email: userEmail, policies } = req.body;
      const to = "prathuishv20033@gmail.com";
      const subject = `Urgent Alert from ${name || 'User'}`;
      
      const message = `
You have received an urgent alert request.

Name: ${name || 'None provided'}
Email: ${userEmail || 'None provided'}
Contact: ${phone || 'None provided'}

Policies:
${policies && policies.length ? JSON.stringify(policies, null, 2) : 'No policies found'}
      `.trim();

      const smtpEmail = process.env.SMTP_EMAIL;
      const smtpPassword = process.env.SMTP_PASSWORD;

      if (!smtpEmail || !smtpPassword) {
        return res.status(500).json({ error: "SMTP_EMAIL or SMTP_PASSWORD environment variables not set. Please set them in app settings." });
      }

      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: smtpEmail,
          pass: smtpPassword
        }
      });

      await transporter.sendMail({
        from: smtpEmail,
        to,
        subject,
        text: message
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Send alert error:", error);
      let errorMessage = "Failed to send alert via SMTP.";
      if (error.message && error.message.includes("Invalid login: 535")) {
        errorMessage = "SMTP Authentication failed. If you are using Gmail, you must use an 'App Password' instead of your regular Google account password. Please generate an App Password in your Google Account settings and update the SMTP_PASSWORD environment variable.";
      } else {
        errorMessage = error.message || errorMessage;
      }
      res.status(500).json({ error: errorMessage });
    }
  });

  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
