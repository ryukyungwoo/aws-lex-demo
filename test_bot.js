import {
  LexModelsV2Client,
  ListBotAliasesCommand
} from "@aws-sdk/client-lex-models-v2";
import {
  LexRuntimeV2Client,
  RecognizeTextCommand,
  DeleteSessionCommand
} from "@aws-sdk/client-lex-runtime-v2";
import readline from "node:readline";
import dotenv from 'dotenv';

dotenv.config();

const lexModelsClient = new LexModelsV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const lexRuntimeClient = new LexRuntimeV2Client({ region: process.env.AWS_REGION || "us-east-1" });
const LOCALE_ID = process.env.LEX_LOCALE_ID || "ko_KR";

async function testBotInteractive(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("\n--- 챗봇 인터랙티브 테스트 시작 ---");
  console.log([
    "사용 방법:",
    "  - /s1 : 시나리오 1 세션으로 전환",
    "  - /s2 : 시나리오 2 세션으로 전환",
    "  - /id : 현재 세션 확인",
    "  - /reset : 현재 세션 초기화(대화 상태 리셋)",
    "  - /done : 인터랙티브 테스트 종료",
    "그 외의 입력은 그대로 봇에 전송됩니다.",
  ].join("\n"));

  try {
    // 별칭 ID 조회
    const aliasRes = await lexModelsClient.send(
      new ListBotAliasesCommand({ botId })
    );
    const botAliasId = aliasRes.botAliasSummaries.find(
      (a) => a.botAliasName === "TestAlias"
    )?.botAliasId;

    if (!botAliasId) {
      console.error("❌ TestAlias를 찾을 수 없습니다.");
      return;
    }
    console.log(`\n테스트할 Bot Alias ID: ${botAliasId}`);

    // 시나리오별 세션 아이디
    const SESSION1 = "interactive-scenario-1";
    const SESSION2 = "interactive-scenario-2";
    let currentSession = SESSION1;

    // readline 인터페이스
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const question = (q) => new Promise((res) => rl.question(q, res));
    const printPrompt = () => process.stdout.write(`[${currentSession === SESSION1 ? "S1" : "S2"}] 너: `);

    printPrompt();

    while (true) {
      const text = await question("");
      const trimmed = text.trim();

      // 명령 처리
      if (trimmed === "/done") {
        console.log("인터랙티브 테스트 종료.");
        break;
      }
      if (trimmed === "/s1") {
        currentSession = SESSION1;
        console.log("→ 시나리오 1 세션으로 전환");
        printPrompt();
        continue;
      }
      if (trimmed === "/s2") {
        currentSession = SESSION2;
        console.log("→ 시나리오 2 세션으로 전환");
        printPrompt();
        continue;
      }
      if (trimmed === "/id") {
        console.log(`현재 세션: ${currentSession}`);
        printPrompt();
        continue;
      }
      if (trimmed === "/reset") {
        try {
          await lexRuntimeClient.send(
            new DeleteSessionCommand({
              botId,
              botAliasId,
              localeId: LOCALE_ID,
              sessionId: currentSession,
            })
          );
          console.log(`세션 초기화 완료: ${currentSession}`);
        } catch (e) {
          console.error("세션 초기화 중 오류:", e);
        }
        printPrompt();
        continue;
      }
      if (!trimmed) {
        printPrompt();
        continue;
      }

      // 봇에 전송
      try {
        const res = await lexRuntimeClient.send(
          new RecognizeTextCommand({
            botId,
            botAliasId,
            localeId: LOCALE_ID,
            sessionId: currentSession,
            text: trimmed,
          })
        );

        if (res.messages?.length) {
          res.messages.forEach((m) => console.log(`< 봇: ${m.content}`));
        } else {
          console.log("< (봇 응답 없음)");
        }
      } catch (e) {
        console.error("요청 중 오류:", e);
      }

      printPrompt();
    }

    rl.close();
    console.log("\n--- 챗봇 인터랙티브 테스트 종료 ---");

  } catch (error) {
    console.error("봇 테스트 중 오류 발생:", error);
    throw error;
  }
}

// 자동 테스트 시나리오
async function runAutomaticTests(botId) {
  if (!botId) {
    console.error("❌ Bot ID가 필요합니다.");
    process.exit(1);
  }

  console.log("\n--- 자동 테스트 시나리오 시작 ---");

  try {
    // 별칭 ID 조회
    const aliasRes = await lexModelsClient.send(
      new ListBotAliasesCommand({ botId })
    );
    const botAliasId = aliasRes.botAliasSummaries.find(
      (a) => a.botAliasName === "TestAlias"
    )?.botAliasId;

    if (!botAliasId) {
      console.error("❌ TestAlias를 찾을 수 없습니다.");
      return;
    }

    const testCases = [
      "아메리카노 주문할게요",
      "라떼 그란데 사이즈로 2개 주문할게요",
      "프라푸치노",
      "카푸치노 벤티로 주세요"
    ];

    for (let i = 0; i < testCases.length; i++) {
      const sessionId = `auto-test-${i + 1}`;
      const text = testCases[i];

      console.log(`\n=== 테스트 케이스 ${i + 1} ===`);
      console.log(`입력: ${text}`);

      try {
        const res = await lexRuntimeClient.send(
          new RecognizeTextCommand({
            botId,
            botAliasId,
            localeId: LOCALE_ID,
            sessionId,
            text,
          })
        );

        if (res.messages?.length) {
          res.messages.forEach((m) => console.log(`봇 응답: ${m.content}`));
        } else {
          console.log("봇 응답 없음");
        }

        console.log(`세션 상태: ${res.sessionState?.intent?.state || 'N/A'}`);

      } catch (e) {
        console.error(`테스트 케이스 ${i + 1} 실행 중 오류:`, e);
      }
    }

    console.log("\n--- 자동 테스트 시나리오 완료 ---");

  } catch (error) {
    console.error("자동 테스트 중 오류 발생:", error);
    throw error;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const botId = process.argv[2];
  const mode = process.argv[3] || "interactive"; // interactive 또는 auto

  if (!botId) {
    console.error("사용법: node test_bot.js <BOT_ID> [interactive|auto]");
    process.exit(1);
  }

  if (mode === "auto") {
    runAutomaticTests(botId).catch(console.error);
  } else {
    testBotInteractive(botId).catch(console.error);
  }
}

export { testBotInteractive, runAutomaticTests };