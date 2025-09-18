import {
  LexModelsV2Client,
  ListBotAliasesCommand,
  DeleteBotAliasCommand,
  DeleteBotCommand
} from "@aws-sdk/client-lex-models-v2";
import { IAMClient, DeleteRoleCommand, DetachRolePolicyCommand, DeleteRolePolicyCommand } from "@aws-sdk/client-iam";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const iamClient = new IAMClient({ region: process.env.AWS_REGION || "us-east-1" });

async function cleanupLexResources(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("--- Lex 리소스 정리 시작 ---");

  try {
    // 1. 별칭 삭제
    console.log("봇 별칭 삭제 중...");
    const aliasRes = await lexModelsClient.send(
      new ListBotAliasesCommand({ botId })
    );

    const testAlias = aliasRes.botAliasSummaries.find(
      (a) => a.botAliasName === "TestAlias"
    );

    if (testAlias?.botAliasId) {
      await lexModelsClient.send(
        new DeleteBotAliasCommand({
          botId,
          botAliasId: testAlias.botAliasId,
        })
      );
      console.log("✅ 봇 별칭 'TestAlias' 삭제 완료");
    } else {
      console.log("봇 별칭이 존재하지 않습니다.");
    }

    // 2. 봇 삭제
    console.log("봇 삭제 중...");
    await lexModelsClient.send(new DeleteBotCommand({ botId }));
    console.log(`✅ 봇 삭제 완료 (Bot ID: ${botId})`);

    console.log("Lex 리소스 정리가 완료되었습니다.");

  } catch (error) {
    console.error("Lex 리소스 정리 중 오류 발생:", error);
    throw error;
  }
}

async function cleanupIAMRole() {
  const ROLE_NAME = "sesac-rkw-lex-service-role";

  console.log("--- IAM 역할 정리 시작 ---");

  try {
    // 1. 관리형 정책 분리
    console.log("관리형 정책 분리 중...");
    try {
      await iamClient.send(new DetachRolePolicyCommand({
        RoleName: ROLE_NAME,
        PolicyArn: "arn:aws:iam::aws:policy/AmazonLexFullAccess"
      }));
      console.log("✅ AmazonLexFullAccess 정책 분리 완료");
    } catch (error) {
      if (error.name !== 'NoSuchEntityException') {
        console.error("정책 분리 중 오류:", error);
      }
    }

    // 2. 인라인 정책 삭제 (있다면)
    try {
      await iamClient.send(new DeleteRolePolicyCommand({
        RoleName: ROLE_NAME,
        PolicyName: "LexInlinePolicy"
      }));
      console.log("✅ 인라인 정책 삭제 완료");
    } catch (error) {
      if (error.name !== 'NoSuchEntityException') {
        console.error("인라인 정책 삭제 중 오류:", error);
      }
    }

    // 3. 역할 삭제
    console.log("IAM 역할 삭제 중...");
    await iamClient.send(new DeleteRoleCommand({
      RoleName: ROLE_NAME
    }));
    console.log(`✅ IAM 역할 '${ROLE_NAME}' 삭제 완료`);

  } catch (error) {
    if (error.name === 'NoSuchEntityException') {
      console.log("IAM 역할이 존재하지 않습니다.");
    } else {
      console.error("IAM 역할 정리 중 오류 발생:", error);
      throw error;
    }
  }
}

async function cleanupAllResources(botId, includeIAMRole = false) {
  try {
    await cleanupLexResources(botId);

    if (includeIAMRole) {
      await cleanupIAMRole();
    } else {
      console.log("IAM 역할은 수동으로 삭제해주세요: sesac-rkw-lex-service-role");
    }

    console.log("\n🎉 모든 리소스 정리가 완료되었습니다!");

  } catch (error) {
    console.error("리소스 정리 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  const includeIAM = process.argv[3] === "--include-iam";

  if (!botId) {
    console.error("사용법: node cleanup_resources.js <BOT_ID> [--include-iam]");
    console.error("예시:");
    console.error("  node cleanup_resources.js bot-123456 # Lex 리소스만 삭제");
    console.error("  node cleanup_resources.js bot-123456 --include-iam # Lex + IAM 역할 삭제");
    process.exit(1);
  }

  cleanupAllResources(botId, includeIAM).catch(console.error);
}

export { cleanupAllResources, cleanupLexResources, cleanupIAMRole };