import { LexModelsV2Client, CreateBotLocaleCommand, DescribeBotLocaleCommand } from "@aws-sdk/client-lex-models-v2";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });

const LOCALE_ID = process.env.LEX_LOCALE_ID || "ko_KR";
const VOICE_ID = process.env.LEX_VOICE_ID || "Seoyeon";
const CONFIDENCE_THRESHOLD = parseFloat(process.env.LEX_CONFIDENCE_THRESHOLD) || 0.4;

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

async function createBotLocale(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("봇 로케일 생성 시작...");

  try {
    await lexModelsClient.send(
      new CreateBotLocaleCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
        description: "한국어 로케일",
        nluIntentConfidenceThreshold: CONFIDENCE_THRESHOLD,
        voiceSettings: { voiceId: VOICE_ID },
      })
    );

    console.log(`봇 로케일(${LOCALE_ID}) 생성 요청 완료.`);
    console.log("봇 로케일 생성이 완료될 때까지 대기 중...");

    while (true) {
      const d = await lexModelsClient.send(
        new DescribeBotLocaleCommand({
          botId,
          botVersion: "DRAFT",
          localeId: LOCALE_ID,
        })
      );

      const status = d.botLocaleStatus;
      console.log(`로케일 상태: ${status}`);

      if (status === "Failed") {
        throw new Error("봇 로케일 생성에 실패했습니다.");
      }
      if (status !== "Creating") {
        console.log("✅ 로케일이 준비되었습니다.");
        break;
      }
      await delay(5000);
    }

    console.log(`로케일 ID: ${LOCALE_ID}`);
    return LOCALE_ID;

  } catch (error) {
    console.error("봇 로케일 생성 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  if (!botId) {
    console.error("사용법: node create_bot_locale.js <BOT_ID>");
    process.exit(1);
  }
  createBotLocale(botId).catch(console.error);
}

export { createBotLocale };