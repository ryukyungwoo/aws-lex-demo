import { createBot } from './create_bot.js';
import { createBotLocale } from './create_bot_locale.js';
import { createSlotTypes } from './create_slot_types.js';
import { createIntent } from './create_intent.js';
import { buildAndDeployBot } from './build_and_deploy_bot.js';
import { testBotInteractive } from './test_bot.js';
import { cleanupAllResources } from './cleanup_resources.js';
import readline from "node:readline";
import dotenv from 'dotenv';

dotenv.config();

console.log("🚀 AWS Lex 봇 전체 설정 시작...");

let botId;
let deploymentInfo;

try {
  // 1. 봇 생성
  console.log("\n=== 1단계: 봇 생성 ===");
  botId = await createBot();

  // 2. 봇 로케일 생성
  console.log("\n=== 2단계: 봇 로케일 생성 ===");
  await createBotLocale(botId);

  // 3. 슬롯 타입 생성
  console.log("\n=== 3단계: 슬롯 타입 생성 ===");
  const slotTypeIds = await createSlotTypes(botId);

  // 4. 인텐트 생성
  console.log("\n=== 4단계: 인텐트 생성 ===");
  const intentData = await createIntent(botId, slotTypeIds);

  // 5. 봇 빌드 및 배포
  console.log("\n=== 5단계: 봇 빌드 및 배포 ===");
  deploymentInfo = await buildAndDeployBot(botId);

  // 6. 봇 테스트
  console.log("\n=== 6단계: 봇 테스트 ===");
  await testBotInteractive(botId);

  console.log("\n🎉 모든 설정이 완료되었습니다!");
  console.log("배포 정보:", deploymentInfo);

} catch (error) {
  console.error("\n❌ 설정 중 오류 발생:", error);
} finally {
  // 정리 여부 확인
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  rl.question("\n생성된 Lex 봇과 리소스를 삭제하시겠습니까? (y/n) ", async (answer) => {
    if (answer.trim().toLowerCase() === "y" && botId) {
      console.log("리소스 정리 중...");
      try {
        await cleanupAllResources(botId, false); // IAM 역할은 보존
        console.log("✅ 리소스 정리 완료");
      } catch (cleanupError) {
        console.error("❌ 정리 중 오류:", cleanupError);
      }
    } else {
      console.log("리소스 정리를 건너뜁니다.");
      if (deploymentInfo) {
        console.log("\n📝 수동 정리 정보:");
        console.log(`- Bot ID: ${deploymentInfo.botId}`);
        console.log(`- Bot Alias ID: ${deploymentInfo.botAliasId}`);
        console.log(`- Published Version: ${deploymentInfo.publishedVersion}`);
        console.log("\n수동 정리 명령:");
        console.log(`node cleanup_resources.js ${deploymentInfo.botId}`);
      }
    }
    rl.close();
  });
}