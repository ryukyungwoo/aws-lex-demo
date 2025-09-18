import {
  LexModelsV2Client,
  BuildBotLocaleCommand,
  DescribeBotLocaleCommand,
  CreateBotVersionCommand,
  DescribeBotVersionCommand,
  CreateBotAliasCommand,
  DescribeBotAliasCommand
} from "@aws-sdk/client-lex-models-v2";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const LOCALE_ID = process.env.LEX_LOCALE_ID || "ko_KR";

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

async function buildAndDeployBot(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("봇 빌드 및 배포 시작...");

  try {
    // 1. 봇 빌드 (DRAFT 로케일 빌드)
    console.log("봇 빌드 시작... (몇 분 소요될 수 있음)");
    await lexModelsClient.send(
      new BuildBotLocaleCommand({
        botId,
        botVersion: "DRAFT",
        localeId: LOCALE_ID,
      })
    );

    // 빌드 완료 대기
    while (true) {
      const d = await lexModelsClient.send(
        new DescribeBotLocaleCommand({
          botId,
          botVersion: "DRAFT",
          localeId: LOCALE_ID,
        })
      );

      const status = d.botLocaleStatus;
      console.log(`빌드 상태: ${status}`);

      if (status === "Built") {
        console.log("✅ 봇 빌드 완료");
        break;
      }
      if (status === "Failed") {
        const reasons = d.failureReasons?.length
          ? d.failureReasons.join("\n")
          : "No specific reason provided by AWS.";
        throw new Error(`봇 빌드에 실패했습니다. 원인:\n${reasons}`);
      }
      await delay(15000);
    }

    // 2. 봇 버전 생성
    console.log("봇 게시 버전 생성 시작...");
    const vres = await lexModelsClient.send(
      new CreateBotVersionCommand({
        botId,
        botVersionLocaleSpecification: { [LOCALE_ID]: { sourceBotVersion: "DRAFT" } },
      })
    );

    const publishedVersion = vres.botVersion;
    console.log(`게시 버전 생성 요청 완료. version=${publishedVersion}`);

    // 버전 생성 완료 대기
    let attempts = 0;
    while (true) {
      try {
        const d = await lexModelsClient.send(
          new DescribeBotVersionCommand({ botId, botVersion: publishedVersion })
        );
        const status = d.botStatus;
        console.log(`게시 버전 상태: ${status}`);

        if (status === "Available") {
          console.log("✅ 게시 버전이 Available 상태입니다.");
          break;
        }
        if (status === "Failed") {
          throw new Error("봇 게시 버전 생성에 실패했습니다.");
        }
      } catch (err) {
        const is404 = err?.name === "ResourceNotFoundException" ||
                      err?.$metadata?.httpStatusCode === 404;
        if (is404) {
          attempts++;
          console.log(`게시 버전 전파 중(404). 재시도 #${attempts}`);
        } else {
          throw err;
        }
      }
      await delay(5000);
    }

    // 3. 봇 별칭 생성
    console.log("봇 별칭 생성 시작...");
    const res = await lexModelsClient.send(
      new CreateBotAliasCommand({
        botAliasName: "TestAlias",
        description: "테스트용 별칭",
        botId,
        botVersion: publishedVersion,
        botAliasLocaleSettings: {
          [LOCALE_ID]: {
            enabled: true,
          },
        },
      })
    );

    const botAliasId = res.botAliasId;
    console.log(`봇 별칭 'TestAlias' 생성 요청 완료. Alias ID: ${botAliasId}`);

    // 별칭 생성 완료 대기
    while (true) {
      const d = await lexModelsClient.send(
        new DescribeBotAliasCommand({ botId, botAliasId })
      );
      const status = d.botAliasStatus;
      console.log(`별칭 상태: ${status}`);

      if (status === "Available") {
        console.log("✅ 별칭이 Available 상태입니다.");
        break;
      }
      if (status === "Failed") {
        throw new Error("봇 별칭 생성에 실패했습니다.");
      }
      await delay(5000);
    }

    console.log("별칭 생성이 전파될 때까지 10초 대기...");
    await delay(10000);

    const result = {
      botId,
      publishedVersion,
      botAliasId,
      localeId: LOCALE_ID
    };

    console.log("✅ 봇 빌드 및 배포 완료:", result);
    return result;

  } catch (error) {
    console.error("봇 빌드 및 배포 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  if (!botId) {
    console.error("사용법: node build_and_deploy_bot.js <BOT_ID>");
    process.exit(1);
  }
  buildAndDeployBot(botId).catch(console.error);
}

export { buildAndDeployBot };