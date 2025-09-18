import { LexModelsV2Client, CreateBotCommand, DescribeBotCommand } from "@aws-sdk/client-lex-models-v2";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });

const BOT_NAME = process.env.LEX_BOT_NAME || "CoffeeOrderBotFromStep2";
const ROLE_ARN = process.env.LEX_ROLE_ARN;

if (!ROLE_ARN || !ROLE_ARN.startsWith("arn:aws:iam")) {
  console.error("❌ LEX_ROLE_ARN 환경 변수가 올바르게 설정되지 않았습니다.");
  process.exit(1);
}

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

async function createBot() {
  console.log("봇 생성 시작...");

  try {
    const res = await lexModelsClient.send(
      new CreateBotCommand({
        botName: BOT_NAME,
        description: "카페 주문을 받는 챗봇",
        roleArn: ROLE_ARN,
        dataPrivacy: { childDirected: false },
        idleSessionTTLInSeconds: parseInt(process.env.LEX_SESSION_TTL) || 300,
      })
    );

    const botId = res.botId;
    console.log(`봇 생성 요청 완료. Bot ID: ${botId}`);

    console.log("봇 생성이 완료될 때까지 대기 중...");
    while (true) {
      const d = await lexModelsClient.send(new DescribeBotCommand({ botId }));
      const status = d.botStatus;
      console.log(`봇 상태: ${status}`);

      if (status === "Available") {
        console.log("✅ 봇이 Available 상태가 되었습니다.");
        break;
      }
      if (status === "Failed") {
        throw new Error("봇 생성에 실패했습니다.");
      }
      await delay(5000);
    }

    console.log(`봇 ID: ${botId}`);
    return botId;

  } catch (error) {
    console.error("봇 생성 중 오류 발생:", error);
    throw error;
  }
}

// 스크립트가 직접 실행될 때만 함수 호출
if (import.meta.url === `file://${process.argv[1]}`) {
  createBot().catch(console.error);
}

export { createBot };